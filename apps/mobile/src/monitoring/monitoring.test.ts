import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Maintenance, Session, TrackingProps, Vehicle } from '../types'
import { Dashboard } from '../Dashboard'
import { History } from './History'
import { Report } from './Report'
import { Alerts } from './Findings'
import { checkupFindings, compare, getAlerts, sessionTime } from './analysis'
import { getMaintenanceAlerts, validateService } from './maintenance'

const polo: Vehicle = {
  id: 'polo', make: 'Volkswagen', model: 'Polo', year: 2026, engine: '1.0', fuel: 'Flex',
  usage: 'normal', survey: { symptoms: [], oil: 'older', review: 'unknown' }, onboardingStep: 4,
  mileage: 15000, createdAt: '2026-01-01T11:00:00Z',
}

const oil: Maintenance = {
  id: 'oil1', vehicleId: polo.id, type: 'oil', description: 'Troca de óleo', date: '2026-08-31', mileage: 12000,
}
const session: Session = {
  id: 'later', vehicleId: polo.id, startedAt: '2026-07-15T12:00:00Z', status: 'complete', mode: 'real',
  name: 'OBD2', findings: [], regime: 'warm_idle', acOn: false, dtcs: [],
  samples: Array.from({ length: 12 }, (_, i) => ({
    timestamp: new Date(Date.UTC(2026, 6, 15, 12, 0, i)).toISOString(),
    rpm: 790, coolant_c: 90, speed_kmh: 0, ltft_pct: 4, stft_pct: 3, battery_v: 14,
  })),
}

const early: Session = { ...session, id: 'earlier', startedAt: '2026-07-01T12:00:00Z' }

test('o relatório preserva sessões antigas e limita o mapa ilustrativo ao exemplo P0171', () => {
  const render = (item: Session) => renderToStaticMarkup(createElement(Report, {
    ...tracking([item]), mode: item.mode, session: item,
  }))
  const audio = { startedMs: 5000, durationMs: 7200, sampleRate: 44100, interrupted: true }
  const real = { ...session, dtcs: ['P0171'], audio }
  assert.match(render(early), /Sem gravação/)
  assert.match(render(real), /7,2 s/)
  assert.match(render(real), /Trecho parcial/)
  assert.doesNotMatch(render(real), /Ver áreas em 3D/)
  const demo = render({ ...real, mode: 'demo' })
  assert.match(demo, /Ver áreas em 3D/)
  assert.doesNotMatch(demo, /Microfone do iPhone/)
  assert.doesNotMatch(render({ ...session, mode: 'demo' }), /Ver áreas em 3D/)
})

test('o prazo usa meses de calendário, respeita fim de mês e isola óleo de revisão', () => {
  const severe = { ...polo, usage: 'severe' } as const
  const prior = getMaintenanceAlerts(severe, [oil], '2027-02-27')
  assert.match(prior.find(a => a.id === 'maintenance-oil')!.detail, /28\.02\.2027|28\/02\/2027/)
  assert.equal(prior.find(a => a.id === 'maintenance-oil')!.level, 'info')
  assert.equal(getMaintenanceAlerts(severe, [oil], '2027-02-28')[0].level, 'attention')
  assert.match(prior.find(a => a.id === 'maintenance-review')!.title, /Confirme/)
  assert.equal(getMaintenanceAlerts(polo, [oil], '2027-02-28')[0].level, 'info')
})

test('considera o primeiro limite atingido, com ou sem perfil de uso', () => {
  const due = { ...polo, mileage: 22000 }
  const reminder = getMaintenanceAlerts(due, [oil], '2026-09-15')[0]
  assert.equal(reminder.level, 'attention')
  assert.match(reminder.detail, /22\.000 km/)
  const unknown = getMaintenanceAlerts({ ...due, usage: 'unknown' }, [oil], '2026-09-15')[0]
  assert.equal(unknown.level, 'attention')
  assert.doesNotMatch(unknown.detail, /2027/)
  const noDistance = getMaintenanceAlerts(due, [{ ...oil, mileage: undefined }], '2026-09-15')
  assert.equal(noDistance.find(a => a.id === 'maintenance-oil')!.level, 'info')
})

test('não aplica prazo do Polo a outro modelo nem usa serviço de outro carro', () => {
  const other = { ...polo, model: 'Golf' }
  assert.equal(getMaintenanceAlerts(other, [oil], '2028-01-01').some(a => a.id === 'maintenance-oil'), false)
  const unrelated = getMaintenanceAlerts(polo, [{ ...oil, vehicleId: 'x' }])
  assert.equal(unrelated.find(a => a.id === 'maintenance-oil')!.level, 'preventive')
})

test('recalcula a partir do serviço mais recente sem depender da ordem de inserção', () => {
  const newer = { ...oil, mileage: 15000, date: '2027-03-04', id: 'newer' }
  const alerts = getMaintenanceAlerts(polo, [oil, newer], '2027-10-01')
  assert.match(alerts.find(a => a.id === 'maintenance-oil')!.detail, /04\/03\/2028/)
})

test('aceita atualizar hodômetro de hoje e rejeita data futura, km negativo e histórico incoerente', () => {
  const today = '2026-09-01'
  const check = (overrides: Partial<Maintenance>) => validateService(polo, [oil], { ...oil, date: today, ...overrides }, today)
  assert.equal(check({ mileage: 15400 }), undefined)
  assert.ok(check({ mileage: 15400, date: '2026-08-31' }))
  assert.ok(check({ date: '2026-09-02' }))
  assert.ok(check({ date: '2026-02-30' }))
  assert.ok(check({ mileage: -1 }))
  assert.ok(check({ mileage: 10500 }))
  assert.ok(check({ type: 'other', description: ' ' }))
})

test('uma simulação nunca cria avisos reais e seus próprios avisos ficam separados por carro', () => {
  const demo: Session = {
    ...session, mode: 'demo',
    findings: [{ id: 'DTC-P0171', title: 'Falha', level: 'attention', detail: '', action: '' }],
  }
  const wrongVehicle = { ...demo, id: 'other', vehicleId: 'x' }
  const real = getAlerts(polo, 'real', [demo, wrongVehicle], [oil])
  assert.equal(real.some(a => a.id === 'DTC-P0171'), false)
  assert.ok(real.some(a => a.id === 'initial'))
  assert.deepEqual(getAlerts(polo, 'demo', [wrongVehicle, demo], [oil]), demo.findings)
  assert.deepEqual(getAlerts(polo, 'demo', [wrongVehicle, early], [oil]), [])
})

test('compara só coletas do mesmo carro, modo e condição com medições suficientes', () => {
  assert.equal(compare(early, session).metrics.length, 5)
  for (const patch of [
    { mode: 'demo' }, { vehicleId: 'outro' }, { acOn: true }, { acOn: null },
    { status: 'interrupted' }, { regime: 'cold_idle' }, { samples: session.samples.slice(1) },
    { samples: session.samples.map(s => ({ ...s, speed_kmh: 5 })) },
    { samples: session.samples.map(s => ({ ...s, stft_pct: undefined })) },
  ] as Partial<Session>[]) {
    assert.ok(compare(early, { ...session, ...patch }).reason)
  }
  assert.ok(compare({ ...early, acOn: null }, { ...session, acOn: null }).reason)
  assert.ok(compare(session, session).reason)
})

test('compara com a última sessão compatível e prioriza achados acima de lembretes', () => {
  const incompatible = { ...early, startedAt: '2026-07-14T12:00:00Z', id: 'ac-on', acOn: true }
  const latest: Session = {
    ...session,
    samples: session.samples.map(s => ({ ...s, battery_v: 13, coolant_c: 96, ltft_pct: 12 })),
    findings: [{ id: 'DTC-P0300', title: 'Falha', level: 'priority', detail: '', action: '' }],
  }
  const alerts = getAlerts(polo, 'real', [early, latest, incompatible], [oil])
  assert.equal(alerts[0].id, 'DTC-P0300')
  for (const id of ['change-battery_v', 'change-coolant_c', 'change-ltft_pct', 'follow-up']) {
    assert.ok(alerts.some(a => a.id === id))
  }
})

function tracking(sessions: Session[]): TrackingProps {
  return {
    vehicle: polo, mode: 'real', sessions, services: [],
    onReport() {}, onCheckup() {}, async onService() {},
  }
}

test('código não reavaliado mantém data e prioridade até a próxima consulta válida, mesmo vazia', () => {
  const original: Session = {
    ...early, dtcs: ['P0300'],
    findings: [
      { id: 'DTC-P0300', title: 'Falha', level: 'priority', detail: '', action: 'Procure a oficina.' },
      { id: 'LTFT-TREND', title: 'Correção', level: 'attention', detail: '', action: '' },
    ],
  }
  const interrupted: Session = { ...session, status: 'interrupted', dtcs: null }
  const middle: Session = { ...interrupted, id: 'middle', startedAt: '2026-07-10T12:00:00Z', status: 'partial' }
  const records = [original, interrupted, middle]
  const alerts = getAlerts(polo, 'real', records, [])
  assert.equal(alerts[0].level, 'priority')
  assert.match(alerts[0].title, /P0300 não reavaliado/)
  assert.ok(alerts[0].detail.includes(sessionTime(original)))
  assert.equal(alerts[0].action, original.findings[0].action)
  assert.ok(alerts.some(a => a.id === 'incomplete'))
  assert.ok(!alerts.some(a => a.id === 'LTFT-TREND'))
  const report = renderToStaticMarkup(createElement(Report, { ...tracking(records), session: interrupted }))
  assert.match(report, /P0300 não reavaliado/)
  assert.match(report, /Histórico/)
  assert.equal(interrupted.dtcs, null)
  assert.deepEqual(interrupted.findings, [])
  for (const dtcs of [[], ['P0171']]) {
    const fresh = getAlerts(polo, 'real', [original, interrupted, { ...middle, dtcs }], [])
    assert.equal(fresh.some(a => a.title.includes('P0300')), false)
    assert.equal(fresh.some(a => a.title.includes('P0171')), dtcs.length > 0)
  }
})

test('a consulta anterior não importa códigos de outro veículo, modo ou de uma leitura futura', () => {
  const pending: Session = { ...session, status: 'partial', dtcs: null }
  const coded = { ...early, dtcs: ['P0300'] }
  const demo: Session = { ...coded, mode: 'demo' }
  const other = { ...coded, vehicleId: 'outro' }
  const newer = { ...coded, startedAt: '2026-07-20T12:00:00Z' }
  assert.deepEqual(checkupFindings([pending, demo, other, newer]), [])
  assert.deepEqual(checkupFindings([{ ...pending, mode: 'demo' }, coded]), [])
  assert.equal(getAlerts(polo, 'real', [pending, demo, other], []).some(a => a.title.includes('P0300')), false)
  const props = tracking([newer, pending, demo, other])
  const report = renderToStaticMarkup(createElement(Report, { ...props, session: pending }))
  assert.doesNotMatch(report, /P0300/)
})

test('início, histórico, central e relatório consideram a mesma queda de tensão entre check-ups', () => {
  const latest = { ...session, samples: session.samples.map(s => ({ ...s, battery_v: 13 })) }
  const demo: Session = { ...session, id: 'demo', mode: 'demo', name: 'Cenário fictício', startedAt: '2026-07-18T12:00:00Z' }
  const props = tracking([demo, early, latest])
  const alerts = getAlerts(polo, 'real', props.sessions, [])
  const home = renderToStaticMarkup(createElement(Dashboard, {
    ...props, alerts, go() {}, report() {}, connected: false,
  }))
  assert.match(home, /Há sinais para conferir/)
  assert.doesNotMatch(home, /Sem alertas na última leitura|Cenário fictício/)
  const history = renderToStaticMarkup(createElement(History, props))
  assert.equal(history.match(/Concluído · 1 aviso/g)?.length, 1)
  assert.doesNotMatch(history, /Cenário fictício/)
  const report = renderToStaticMarkup(createElement(Report, { ...props, session: latest }))
  const center = renderToStaticMarkup(createElement(Alerts, props))
  for (const page of [home, report, center]) assert.match(page, /Tensão da central diminuiu/)
  const prior = renderToStaticMarkup(createElement(Report, { ...props, session: early }))
  assert.doesNotMatch(prior, /Tensão da central diminuiu/)
})
