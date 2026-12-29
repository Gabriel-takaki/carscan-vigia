import { newId } from '../data/id'
import type { EngineClip, Finding, Sample, Session } from '../types'
import { decodeFaults, decodePid, lines, pids, setup, signals } from './protocol'
import type { Command } from './protocol'

export const scenarios = {
  normal: 'Referência',
  degradacao: 'Tendência',
  falha: 'Falha simulada',
} as const

export type Scenario = keyof typeof scenarios
export type Conditions = Pick<Session, 'regime' | 'acOn'>

export interface Progress {
  stage: 'connecting' | 'adapter' | 'ecu' | 'samples' | 'codes' | 'analysis'
  percent: number
  count: number
  sample?: Sample
  dtcs?: string[] | null
}

export type FinishRecording = (keep: boolean) => Promise<EngineClip | undefined>

export interface Capture {
  vehicleId: string
  signal: AbortSignal
  progress: (update: Progress) => void
  onConnection: (connected: boolean) => void
  record?: (id: string) => Promise<FinishRecording>
}

export type Acquisition = (capture: Capture) => Promise<Session>
type Query = (command: Command) => Promise<string>

export function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new Error('Coleta cancelada.'))
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, ms)
    function cancel() {
      clearTimeout(timer)
      reject(new Error('Coleta cancelada.'))
    }
    signal.addEventListener('abort', cancel, { once: true })
  })
}

function dtcFinding(code: string): Finding {
  const finding: Finding = {
    id: 'DTC-' + code, level: 'attention', title: 'Código de falha ' + code,
    detail: 'A central registrou o código ' + code + '. A causa precisa de confirmação.',
    action: 'Leve o relatório à oficina para identificar a origem do código.',
  }
  if (code === 'P0171') {
    finding.title = 'Mistura pobre · P0171'
    finding.detail = 'A central indicou excesso de ar em relação ao combustível. Isso pode alterar o funcionamento do motor.'
    finding.action = 'Peça à oficina para verificar a entrada de ar e a alimentação de combustível.'
  }
  if (code === 'P0300' || code === 'P0301') {
    finding.level = 'priority'
    finding.title = 'Falha de combustão · ' + code
    finding.detail = code === 'P0301'
      ? 'A central registrou falha de combustão no primeiro cilindro, o que pode causar funcionamento irregular.'
      : 'A central registrou falhas de combustão, que podem causar funcionamento irregular.'
    finding.action = 'Consulte o manual do veículo e procure uma oficina para verificar o motor.'
  }
  return finding
}

function comparable(samples: Sample[]) {
  return samples.filter(({ rpm, coolant_c, ltft_pct, speed_kmh }) =>
    rpm !== undefined && rpm >= 650 && rpm <= 1050 &&
    coolant_c !== undefined && coolant_c >= 75 && coolant_c <= 115 &&
    (speed_kmh === undefined || speed_kmh === 0) &&
    ltft_pct !== undefined)
}

export function evaluate(session: Pick<Session, 'regime' | 'samples' | 'dtcs'>): Finding[] {
  const findings = (session.dtcs ?? []).map(dtcFinding)
  const valid = comparable(session.samples)
  if (session.regime !== 'warm_idle' || valid.length < 12) return findings

  // The same first and last six-point windows as carscan/condition.py.
  const meanTrim = (points: Sample[]) => points.reduce((sum, point) => sum + point.ltft_pct!, 0) / points.length
  const last = valid.slice(-6)
  const late = meanTrim(last)
  const change = late - meanTrim(valid.slice(0, 6))
  if (late >= 12 && change >= 5) {
    findings.push({
      id: 'LTFT-TREND', level: 'attention', title: 'Correção de combustível em alta',
      detail: 'A central aumentou a correção de combustível em ' + change.toFixed(1).replace('.', ',') +
        ' pontos percentuais durante a leitura. Isso pode indicar mudanças na mistura de ar e combustível.',
      action: 'Repita o check-up nas mesmas condições. Se a mudança persistir, peça uma inspeção da admissão e da alimentação.',
    })
  }
  if (last.every(point => point.coolant_c! >= 108)) {
    findings.push({
      id: 'COOLANT-WINDOW', level: 'attention', title: 'Temperatura elevada na coleta',
      detail: 'As seis últimas leituras válidas ficaram em 108 °C ou mais. A faixa esperada varia conforme o veículo.',
      action: 'Confira os avisos do painel e siga as orientações do manual sobre temperatura.',
    })
  }
  return findings
}

function sessionFor(vehicleId: string, mode: Session['mode'], name: string, conditions: Conditions): Session {
  return {
    id: newId(), startedAt: new Date().toISOString(), vehicleId, mode, name, ...conditions,
    status: 'complete', samples: [], dtcs: null, findings: [],
  }
}

export function demoSamples(scenario: Scenario, start: number): Sample[] {
  const round = (v: number) => Math.round(v * 100) / 100
  return Array.from({ length: 40 }, (_, i) => {
    const phase = i / 39
    const wave = Math.sin(i * .72) * .4
    return {
      timestamp: new Date(start + i * 75).toISOString(),
      rpm: round(770 + Math.sin(i * .92) * 18),
      coolant_c: round(89 + phase * 3),
      battery_v: round(14 + Math.sin(i * .37) * .08),
      speed_kmh: 0,
      ltft_pct: round(scenario === 'normal' ? 3.3 + wave : 3.5 + phase * (scenario === 'falha' ? 18 : 13) + wave),
      stft_pct: round(scenario === 'normal' ? 1.8 + Math.cos(i * .55) * 1.1 : 2.7 + phase * 5 + Math.cos(i * .6) * 1.2),
    }
  })
}

export function simulator(scenario: Scenario): Acquisition {
  return async ({ vehicleId, signal, progress }) => {
    const session = sessionFor(vehicleId, 'demo', scenarios[scenario], { regime: 'warm_idle', acOn: false })
    session.notes = 'Demonstração com dados fictícios em marcha lenta aquecida e ar-condicionado desligado.'
    progress({ stage: 'connecting', count: 0, percent: 3 })
    await pause(380, signal)
    progress({ stage: 'adapter', count: 0, percent: 9 })
    await pause(380, signal)
    const samples = demoSamples(scenario, Date.now())
    for (const sample of samples) {
      await pause(75, signal)
      const count = session.samples.push(sample)
      progress({ stage: count < 5 ? 'ecu' : 'samples', count, sample, percent: 12 + count * 2 })
    }
    session.dtcs = scenario === 'falha' ? ['P0171'] : []
    progress({ stage: 'codes', count: samples.length, sample: samples[samples.length - 1], dtcs: session.dtcs, percent: 96 })
    await pause(500, signal)
    session.findings = evaluate(session)
    progress({ stage: 'analysis', count: samples.length, sample: samples[samples.length - 1], dtcs: session.dtcs, percent: 100 })
    await pause(350, signal)
    return session
  }
}

function assessCoverage(session: Session) {
  const notes: string[] = []
  if (session.dtcs === null) notes.push('A central não forneceu uma lista completa de códigos.')
  const missing = pids.some(pid => !session.samples.some(point => point[signals[pid]] !== undefined))
  if (missing) notes.push('Um ou mais sinais ficaram indisponíveis.')
  if (session.regime !== 'warm_idle') {
    notes.push('As regras de tendência exigem marcha lenta com o motor aquecido.')
  } else if (comparable(session.samples).length < 12) {
    notes.push('Faltaram amostras válidas para analisar a tendência em marcha lenta aquecida.')
  }
  if (notes.length) {
    session.status = 'partial'
    session.notes = notes.join(' ')
  }
}

// This function can be exercised against a scripted ELM without loading the BLE plugin.
export async function captureElm(capture: Capture, conditions: Conditions, query: Query): Promise<Session> {
  const { vehicleId, progress, signal, onConnection } = capture
  const identity = lines('ATI', await query('ATI'))
  if (!identity.some(line => /^(?:ELM\s*327|OBDLink|STN\d+|vLinker)/i.test(line))) {
    throw new Error('O dispositivo escolhido não se identificou como um adaptador ELM compatível.')
  }
  for (const command of setup) {
    if (!lines(command, await query(command)).includes('OK')) {
      throw new Error('O adaptador não aceitou a configuração de leitura. Confira o modelo indicado na caixa.')
    }
  }

  const session = sessionFor(vehicleId, 'real', 'Check-up OBD2', conditions)
  const target = 16
  let current: Sample | undefined
  let finish: FinishRecording | undefined
  try {
    // Start only after the ELM handshake, just before the first sensor request.
    if (signal.aborted) throw new Error('Coleta cancelada.')
    if (capture.record) {
      try {
        finish = await capture.record(session.id)
      } catch {
        session.audioUnavailable = true
      }
    }
    if (signal.aborted) throw new Error('Coleta cancelada.')
    session.startedAt = new Date().toISOString()
    for (let i = 0; i < target; i++) {
      current = undefined
      for (const pid of pids) {
        const value = decodePid(pid, await query(pid))
        if (value === null) continue
        const firstReading = session.samples.length === 0
        if (!current) {
          current = { timestamp: new Date().toISOString() }
          session.samples.push(current)
        }
        current[signals[pid]] = value
        if (pid === '010D' && value > 0) throw new Error('O veículo indicou movimento. Retome o teste somente com o carro estacionado.')
        if (firstReading) {
          onConnection(true)
          progress({ stage: 'ecu', count: 1, sample: { ...current }, percent: 15 })
        }
      }
      if (!current) throw new Error('A central não enviou dados válidos. Confira a ignição e a conexão do adaptador.')
      progress({ stage: 'samples', count: i + 1, sample: current, percent: 15 + Math.round(75 * (i + 1) / target) })
      if (i + 1 < target) await pause(200, signal)
    }
    progress({ stage: 'codes', count: target, sample: current, percent: 93 })
    const protocol = lines('ATDPN', await query('ATDPN'))[0] ?? ''
    if (/^A?[1-9]$/.test(protocol)) {
      session.dtcs = decodeFaults(await query('03'), /[6-9]$/.test(protocol))
    }
    assessCoverage(session)
    progress({ stage: 'analysis', count: target, sample: current, percent: 100, dtcs: session.dtcs })
  } catch (error) {
    if (!session.samples.length) throw error
    session.status = 'interrupted'
    session.notes = error instanceof Error ? error.message : 'A comunicação com o adaptador foi interrompida.'
  } finally {
    if (finish) {
      const keep = session.samples.length > 0
      const clip = await finish(keep).catch(() => undefined)
      if (keep && clip) session.audio = clip
      else if (keep) session.audioUnavailable = true
    }
  }
  session.findings = evaluate(session)
  return session
}
