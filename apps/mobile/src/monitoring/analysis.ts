import type { Finding, Maintenance, Mode, Sample, Session, Vehicle } from '../types'
import { byLevel, getMaintenanceAlerts, localDay } from './maintenance'

export const signals = {
  ltft_pct: { label: 'Ajuste de longo prazo', unit: '%', code: 'LTFT' },
  rpm: { label: 'Rotação', unit: 'rpm', code: 'RPM' },
  coolant_c: { label: 'Líquido de arrefecimento', unit: '°C', code: 'ECT' },
  battery_v: { label: 'Tensão da central', unit: 'V', code: 'Tensão' },
  stft_pct: { label: 'Ajuste de curto prazo', unit: '%', code: 'STFT' },
  speed_kmh: { label: 'Velocidade', unit: 'km/h', code: 'Velocidade' },
}
export type Signal = Exclude<keyof Sample, 'timestamp'>
export const signalKeys = Object.keys(signals) as Signal[]
export const statuses = { interrupted: 'Interrompido', partial: 'Parcial', complete: 'Concluído' }

export function number(value: number, key: Signal) {
  return value.toLocaleString('pt-BR', { maximumFractionDigits: key === 'battery_v' ? 2 : 1 })
}

export function sessionTime(session: Session) {
  return new Date(session.startedAt).toLocaleString('pt-BR', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export function sessionsFor(sessions: Session[], vehicleId: string, mode: Mode) {
  return sessions.filter(s => s.vehicleId === vehicleId && s.mode === mode)
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
}

export function values(samples: Sample[], key: Signal) {
  return samples.map(s => s[key]).filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
}

export function mean(items: number[]) {
  return items.reduce((sum, item) => sum + item, 0) / items.length
}

// Mirror the API's warm-idle filters. Reject driving samples even if their RPM fits.
function idleMeasurements(session: Session) {
  return session.samples.filter(({ rpm, coolant_c, speed_kmh }) =>
    rpm !== undefined && rpm >= 650 && rpm <= 1050 &&
    coolant_c !== undefined && coolant_c >= 75 && coolant_c <= 115 &&
    (speed_kmh === undefined || speed_kmh === 0))
}

export interface Metric {
  key: Signal
  before: number
  after: number
}

interface Comparison {
  reason?: string
  metrics: Metric[]
}

export function compare(before: Session, after: Session): Comparison {
  if (before.id === after.id) return { reason: 'Escolha dois check-ups diferentes.', metrics: [] }
  if (before.mode !== after.mode || before.vehicleId !== after.vehicleId) {
    return { reason: 'Use o mesmo veículo e o mesmo modo nos dois check-ups.', metrics: [] }
  }
  if (before.status === 'interrupted' || after.status === 'interrupted') {
    return { reason: 'Uma das leituras foi interrompida. Repita o check-up para comparar.', metrics: [] }
  }
  if (before.regime !== 'warm_idle' || after.regime !== 'warm_idle') {
    return { reason: 'Compare duas leituras com o motor aquecido em marcha lenta.', metrics: [] }
  }
  if (before.acOn == null || before.acOn !== after.acOn) {
    return { reason: 'O estado do ar-condicionado precisa ser conhecido e igual nos dois testes.', metrics: [] }
  }

  const left = idleMeasurements(before)
  const right = idleMeasurements(after)
  const metrics = signalKeys.flatMap(key => {
    if (key === 'speed_kmh') return []
    const earlier = values(left, key)
    const later = values(right, key)
    if (earlier.length < 12 || later.length < 12) return []
    return [{ key, before: mean(earlier), after: mean(later) }]
  })
  if (metrics.filter(m => m.key !== 'battery_v').length < 4) {
    return {
      reason: 'Cada teste precisa de 12 leituras válidas de rotação, temperatura e ajustes de combustível (STFT e LTFT) em marcha lenta aquecida.',
      metrics: [],
    }
  }
  return { metrics }
}

// These thresholds select changes worth repeating. They are not manufacturer limits.
const watchChanges: Partial<Record<Signal, number>> = { battery_v: 0.5, coolant_c: 5, ltft_pct: 5 }

function changesFromLast(sessions: Session[], index: number): Finding[] {
  const latest = sessions[index]
  if (latest.status === 'interrupted' || latest.regime !== 'warm_idle' || latest.acOn == null) return []
  for (let i = index + 1; i < sessions.length; i++) {
    const earlier = sessions[i]
    if (Date.parse(earlier.startedAt) >= Date.parse(latest.startedAt)) continue
    const { reason, metrics } = compare(earlier, latest)
    if (reason) continue
    const changes: Finding[] = []
    for (const { key, before, after } of metrics) {
      const threshold = watchChanges[key]
      const delta = after - before
      if (!threshold || Math.abs(delta) < threshold - 1e-6) continue
      const { unit, label } = signals[key]
      changes.push({
        id: 'change-' + key, level: 'preventive',
        title: label + (delta > 0 ? ' aumentou' : ' diminuiu'),
        detail: 'A média passou de ' + number(before, key) + ' ' + unit + ' para ' + number(after, key) + ' ' + unit +
          ' desde ' + sessionTime(earlier) + '. A diferença merece uma nova leitura.',
        action: 'Repita nas mesmas condições e confira no histórico se a mudança persiste.',
      })
    }
    return changes
  }
  return []
}

function unverifiedCodes(history: Session[], index: number): Finding[] {
  const current = history[index]
  if (current.dtcs !== null) return []
  for (let i = index + 1; i < history.length; i++) {
    const prior = history[i]
    if (prior.vehicleId !== current.vehicleId || prior.mode !== current.mode ||
        Date.parse(prior.startedAt) >= Date.parse(current.startedAt) || prior.dtcs === null) continue
    // An empty response is conclusive for that session. Never look past it for older codes.
    return prior.dtcs.map(code => {
      const original = prior.findings.find(f => f.id === 'DTC-' + code)
      return {
        id: 'previous-DTC-' + code,
        level: original?.level ?? 'attention',
        title: 'Código ' + code + ' não reavaliado',
        detail: 'Registrado em ' + sessionTime(prior) + '. Neste check-up, a central não forneceu a lista de códigos.',
        action: original?.action ?? 'Repita a leitura e leve o relatório anterior à oficina.',
      }
    })
  }
  return []
}

// Use sessionsFor's newest-first order so each report only consults its own past.
export function checkupFindings(history: Session[], index = 0): Finding[] {
  if (!history[index]) return []
  return [
    ...history[index].findings,
    ...unverifiedCodes(history, index),
    ...changesFromLast(history, index),
  ].sort(byLevel)
}

export function getAlerts(vehicle: Vehicle, mode: Mode, sessions: Session[], services: Maintenance[]): Finding[] {
  const history = sessionsFor(sessions, vehicle.id, mode)
  const latest = history[0]
  const alerts = checkupFindings(history)

  if (latest && latest.status !== 'complete') {
    alerts.push({
      id: 'incomplete', title: 'Repita o check-up', level: 'preventive',
      detail: latest.notes || 'Alguns parâmetros ficaram indisponíveis.',
      action: 'Veja quais dados faltaram no relatório e confira a conexão antes de repetir.',
    })
  }
  // Reminders and user reports belong to real vehicles even when the demo is empty.
  if (mode === 'demo') return alerts.sort(byLevel)
  alerts.push(...getMaintenanceAlerts(vehicle, services))
  if (vehicle.survey.symptoms.length) {
    alerts.push({
      id: 'reported', title: 'Sinais relatados no cadastro',
      level: vehicle.survey.symptoms.includes('Luzes acesas no painel') ? 'attention' : 'preventive',
      detail: vehicle.survey.symptoms.join(' · ') + '. Alguns sintomas podem ocorrer sem gerar um código de falha.',
      action: 'Confira as indicações do painel no manual e relate os sintomas à oficina.',
    })
  }
  if (!latest) {
    alerts.push({
      id: 'initial', level: 'info', title: 'Faça o primeiro check-up',
      detail: 'A primeira leitura do veículo servirá de referência para as próximas.',
      action: 'Com o carro estacionado, inicie uma leitura pelo adaptador OBD2.',
    })
  } else if (latest.status === 'complete' &&
    services.some(s => s.vehicleId === vehicle.id && s.date > localDay(new Date(latest.startedAt)))) {
    alerts.push({
      id: 'follow-up', level: 'info', title: 'Confira o carro após o serviço',
      detail: 'A última manutenção registrada é posterior à leitura mais recente.',
      action: 'Faça um check-up nas mesmas condições para acompanhar as mudanças.',
    })
  }
  return alerts.sort(byLevel)
}
