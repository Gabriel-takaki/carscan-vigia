import type { Finding, Maintenance, Vehicle } from '../types'

export const serviceNames = {
  oil: 'Troca de óleo',
  review: 'Revisão periódica',
  other: 'Outro serviço',
}

export const poloManual = 'https://www.vw.com.br/idhub/content/dam/onehub_pkw/importers/br/literatura-de-bordo/manual-novo-polo/my26/26A_5B1_POL_66_Manual_de_instrucoes.pdf#page=224'

export function isPolo2026(vehicle: Pick<Vehicle, 'make' | 'model' | 'year'>) {
  return vehicle.year === 2026 && /^(vw|volkswagen)$/i.test(vehicle.make.trim()) &&
    /^polo(\s|$)/i.test(vehicle.model.trim())
}

// A service date is a calendar day in the driver's locale, not a UTC instant.
export function localDay(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

export function displayDay(day: string) {
  return day.split('-').reverse().join('/')
}

function monthsAfter(day: string, months: number) {
  const [year, month, date] = day.split('-').map(Number)
  const lastDay = new Date(year, month + months, 0).getDate()
  return localDay(new Date(year, month - 1 + months, Math.min(date, lastDay)))
}

export function validateService(vehicle: Vehicle, services: Maintenance[], item: Maintenance, today = localDay()) {
  if (item.vehicleId !== vehicle.id) return 'Confira qual veículo está selecionado.'
  const date = new Date(item.date + 'T12:00:00')
  if (!Number.isFinite(date.getTime()) || localDay(date) !== item.date || item.date > today) {
    return 'Escolha a data em que o serviço foi realizado, até hoje.'
  }
  if (item.type === 'other' && !item.description.trim()) return 'Descreva o serviço realizado.'
  const km = item.mileage
  if (km === undefined) return
  if (!Number.isSafeInteger(km) || km < 0) return 'Informe a quilometragem em números inteiros.'
  if (item.date < today && km > vehicle.mileage) {
    return 'A quilometragem passou da atual. Atualize o veículo na Garagem ou confira a data.'
  }
  const conflict = services.some(s => s.vehicleId === vehicle.id && s.mileage !== undefined &&
    ((s.date < item.date && s.mileage > km) || (s.date > item.date && s.mileage < km)))
  if (conflict) return 'A quilometragem está fora de ordem. Confira as datas e o histórico de serviços.'
}

export const levelOrder = { priority: 0, attention: 1, preventive: 2, info: 3 }

export function byLevel(a: Finding, b: Finding) {
  return levelOrder[a.level] - levelOrder[b.level]
}

function serviceReminder(vehicle: Vehicle, type: 'oil' | 'review', last: Maintenance | undefined, today: string): Finding | undefined {
  const id = 'maintenance-' + type
  const name = type === 'oil' ? 'troca de óleo' : 'revisão'
  const polo = isPolo2026(vehicle)
  if (!last) {
    if (vehicle.fuel === 'Elétrico' && type === 'oil') return
    const when = vehicle.survey[type]
    if (!when || when === 'unknown') {
      return {
        id, level: 'info', title: 'Confirme a última ' + name,
        detail: 'A data ajuda a acompanhar o próximo serviço.',
        action: 'Consulte o comprovante e registre a manutenção que já fez.',
      }
    }
    const period = { recent: 'recentemente', sixToTwelve: 'há 6 a 12 meses', older: 'há mais de um ano' }
    const check = when === 'older' || (when === 'sixToTwelve' && polo && vehicle.usage === 'severe')
    return {
      id, level: check ? 'preventive' : 'info', title: 'Verifique o prazo da ' + name,
      detail: 'No cadastro, você informou que fez esse serviço ' + period[when] + '. A data exata e a quilometragem influenciam o prazo.',
      action: 'Confira o intervalo no manual e registre o serviço com a data do comprovante.',
    }
  }
  if (!polo) return

  // Manual brasileiro do Polo 2026, "Troca de óleo do motor" e pp. 222–223.
  // Aplica-se o primeiro limite atingido.
  const dueKm = last.mileage === undefined ? null : last.mileage + 10_000
  const dueDate = vehicle.usage === 'unknown' ? null : monthsAfter(last.date, vehicle.usage === 'severe' ? 6 : 12)
  const due = (dueKm !== null && vehicle.mileage >= dueKm) || (dueDate !== null && today >= dueDate)
  const limits = []
  if (dueDate) limits.push(displayDay(dueDate))
  if (dueKm !== null) limits.push(dueKm.toLocaleString('pt-BR') + ' km')
  const guidance = []
  if (!dueDate) guidance.push('Confirme na Garagem se o uso é normal ou severo para estimar a data.')
  if (dueKm === null) guidance.push('Consulte o comprovante para conferir também o limite de quilometragem.')
  if (due) guidance.unshift('Programe o serviço ou registre a manutenção realizada.')
  if (!guidance.length) guidance.push('Acompanhe o tempo e a quilometragem até o próximo serviço.')

  let detail = 'Último serviço em ' + displayDay(last.date) + '.'
  if (limits.length) detail += ' Limite em ' + limits.join(' ou ') + (limits.length === 2 ? ', o que ocorrer primeiro.' : '.')
  return {
    id, level: due ? 'attention' : 'info',
    title: due ? 'Prazo de ' + name + ' atingido' : 'Próxima ' + name,
    detail, action: guidance.join(' '),
  }
}

export function getMaintenanceAlerts(vehicle: Vehicle, services: Maintenance[], today = localDay()): Finding[] {
  const records = services.filter(s => s.vehicleId === vehicle.id).sort((a, b) =>
    b.date.localeCompare(a.date) || (b.mileage ?? -1) - (a.mileage ?? -1))
  const result: Finding[] = []
  for (const type of ['oil', 'review'] as const) {
    const reminder = serviceReminder(vehicle, type, records.find(s => s.type === type), today)
    if (reminder) result.push(reminder)
  }
  return result.sort(byLevel)
}
