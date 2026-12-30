import { Capacitor, registerPlugin } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { newId } from '../data/id'
import type { Sample, Session } from '../types'
import { bluetooth, scanAdapters, type Adapter } from './bluetooth'
import { pause, type Capture, type Conditions } from './acquisition'
import { canSource, decodePid, encode, lines, setup, signals, type Command } from './protocol'

type Environment = { simulator: boolean; openPanel: boolean }
const motion = registerPlugin<{
  environment(): Promise<Environment>
  start(): Promise<{available: boolean}>
  sample(): Promise<NonNullable<Sample['acceleration']>>
  stop(): Promise<void>
}>('VigiaMotion')
export const environment = Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('VigiaMotion')
  ? motion.environment().catch(() => ({ simulator: false, openPanel: false }))
  : Promise.resolve({ simulator: false, openPanel: false })

type Host = { instance: string; at: number; status: string; scanning: boolean; readers: Adapter[]; ready: boolean; selected: string }
const file = (key: string) => ({ path: 'VigiaBLE/' + key + '.json', directory: Directory.Cache, encoding: Encoding.UTF8 })
async function read<T>(key: string): Promise<T> {
  const { data } = await Filesystem.readFile(file(key))
  return JSON.parse(data as string)
}
export async function hostState() {
  const s = await read<Host>('state').catch(() => null)
  if (!s || Math.abs(Date.now() - s.at) > 3500) throw Error('Inicie o VIGIA BLE no Mac e tente novamente.')
  return s
}
async function request(instance: string, op: string, signal?: AbortSignal, other: Record<string,string> = {}) {
  const id = newId(), at = Date.now()
  if (signal?.aborted) throw Error('Leitura encerrada.')
  await Filesystem.writeFile({ ...file('request'), data: JSON.stringify({instance, id, at, op, ...other}) })
  do {
    if (signal?.aborted) throw Error('Leitura encerrada.')
    const reply = await read<{id: string; value: string; error: string}>('reply').catch(() => null)
    if (reply?.id === id) {
      if (reply.error) throw Error(reply.error)
      return reply.value
    }
    await new Promise(resolve => setTimeout(resolve, 24))
  } while (Date.now()-at < (op === 'close' ? 1200 : 14000))
  throw Error('O Bluetooth do Mac não respondeu. Reinicie o VIGIA BLE.')
}

export async function findReaders(mac: boolean, signal: AbortSignal) {
  if (!mac) return scanAdapters(signal)
  const s = await hostState()
  if (!s.scanning) await request(s.instance, 'scan', signal)
  for (let i = 0; i < 34; i++) {
    await pause(250,signal)
    const state = await hostState()
    if (!state.scanning) return state.readers
  }
  throw Error('A busca excedeu o tempo limite.')
}

export function stationary(reply: string) {
  const speeds = lines('010D',reply).map(line => decodePid('010D',line))
  if (!speeds.length || speeds.includes(null)) throw Error('Não foi possível confirmar a velocidade. Medição encerrada.')
  if (speeds.some(v => v !== 0)) throw Error('Movimento do veículo detectado. Medição encerrada.')
  return speeds[0]!
}

type Query = (command: Command) => Promise<string>
const fuelPids = ['0106','0107','0105'] as const

// Never substitute a prior value, average two ECUs, or turn NO DATA into zero.
export function oneReading(pid: '010C' | '0142' | typeof fuelPids[number], reply: string, source?: string) {
  const values = lines(pid,reply).filter(row => !source || canSource(row) === source).map(row => decodePid(pid,row))
  return values.length && values.every(v => v === values[0]) ? values[0] : null
}

// 19 01 09 requests the count matching testFailed OR confirmedDTC.
// Only the expected 778 single frame, complete status mask and echoed subfunction qualify.
export function decodeBcm(reply: string): NonNullable<Sample['bcm']> {
  const at = new Date().toISOString()
  const rows = reply.toUpperCase().split(/[\r\n>]/).map(s=>s.replace(/\s/g,'')).filter(s=>s && s!=='190109')
  const row = rows.length === 1 ? rows[0] : ''
  const match = /^778065901([A-F\d]{2})[A-F\d]{2}([A-F\d]{4})(?:[A-F\d]{2})?$/.exec(row)
  if (match && (parseInt(match[1],16) & 9) === 9) {
    const count = parseInt(match[2],16)
    return {at,state:'read',count,message:'CAN 778 · '+count+' código'+(count===1?'':'s')+' com teste falho ou falha confirmada.'}
  }
  const negative = /^778037F19([A-F\d]{2})(?:[A-F\d]{2}){0,4}$/.exec(row)
  if (negative) return {at,state:'refused',message:'CAN 778 · Consulta sem contagem (resposta '+negative[1]+').'}
  const messages:Record<string,string> = {
    PROTOCOL:'Protocolo incompatível.', FILTER:'O leitor não aceitou o filtro.',
    HEADER:'O leitor não aceitou o endereço.', TIMEOUT:'Tempo esgotado.', NODATA:'Sem resposta da central.',
  }
  return {at,state:'unavailable',message:messages[row] ?? 'Sem resposta válida para a contagem.'}
}

// The Polo responds from both 7E9 and 7E8. Only 7E8 also reports both fuel trims.
// Lock the source for the entire run even when the order changes or one ECU drops out.
function rpmSource(reply: string) {
  const sources = new Set(lines('010C',reply).map(canSource))
  if (sources.has('7E8')) return '7E8'
  if (sources.has('18DAF110')) return '18DAF110'
  if (sources.size === 1) return [...sources][0]
}

export async function streamRpm(capture: Capture, _conditions: Conditions, query: Query,
  withMotion = false, limit = 90000, probe?: () => Promise<string>): Promise<Session> {
  const { signal, progress } = capture
  if (!lines('ATI', await query('ATI')).some(line => /^(ELM\s*327|OBDLink|STN\d+|vLinker)/i.test(line))) {
    throw Error('O leitor não se identificou como ELM compatível.')
  }
  for (const cmd of setup) {
    if (cmd === 'ATH0' && lines('ATH1',await query('ATH1')).includes('OK')) continue
    if (!lines(cmd, await query(cmd)).includes('OK')) throw Error('O leitor recusou a configuração.')
  }
  let bcm: Sample['bcm']
  if (probe) {
    stationary(await query('010D'))
    if (!signal.aborted) bcm=decodeBcm(await probe())
  }
  const samples: Sample[] = []
  const start = Date.now()
  const session: Session = {
    id: newId(), vehicleId: capture.vehicleId, mode: 'real', name: 'Rotação ao vivo',
    status: 'complete', regime: 'other', acOn: null, startedAt: new Date(start).toISOString(),
    dtcs: null, findings: [], samples,
  }
  const sensor = withMotion && await motion.start().then(s => s.available).catch(() => false)
  let source: string | undefined
  let misses = 0
  try {
    while (!signal.aborted && Date.now() - start < limit) {
      const speed_kmh = stationary(await query('010D'))
      if (signal.aborted || Date.now()-start >= limit) break
      const reply = await query('010C')
      if (!samples.length) source = rpmSource(reply)
      const rpm = oneReading('010C',reply,source)
      if (rpm === null) {
        if (++misses >= 3) {
          if (/NO DATA/i.test(reply)) throw Error('Sem resposta de rotação (010C) após 3 tentativas. Confira a ignição e o leitor.')
          if (source && !lines('010C',reply).some(row=>canSource(row)===source)) {
            throw Error('A central ' + source + ' deixou de enviar a rotação. Tente uma nova leitura.')
          }
          throw Error('Respostas de rotação inválidas ou divergentes após 3 tentativas. Busque o leitor novamente.')
        }
        await pause(120,signal)
        continue
      }
      misses = 0
      if (signal.aborted || Date.now()-start >= limit) break
      const point: Sample = { timestamp: new Date().toISOString(), rpm, speed_kmh, rpmSource: source }
      if (!samples.length && bcm) point.bcm = bcm
      if (sensor) {
        const a = await motion.sample().catch(() => undefined)
        if (a && [a.x,a.y,a.z].every(Number.isFinite)) point.acceleration = a
      }
      samples.push(point)
      // Interleave one extra read with each speed/RPM pair. Time each response separately.
      const pid = fuelPids[(samples.length - 1) % fuelPids.length]
      try {
        if (!signal.aborted && Date.now()-start < limit) {
          const volts = oneReading('0142',await query('0142'),source)
          point.voltageAt = new Date().toISOString()
          if (volts !== null) point.battery_v = volts
        }
        if (!signal.aborted && Date.now()-start < limit) {
          const value = oneReading(pid,await query(pid),source)
          const key = signals[pid]
          point.fuelRead = {key,timestamp:new Date().toISOString()}
          if (value !== null) point[key] = value
        }
      } finally {
        progress({stage:'samples',percent:Math.min(100,100*(Date.now()-start)/limit),count:samples.length,sample:point})
      }
      await pause(65,signal)
    }
  } catch (e) {
    if (!samples.length) throw e
    if (!signal.aborted) {
      session.status = 'interrupted'
      session.notes = e instanceof Error ? e.message : 'Sinal interrompido.'
    }
  } finally {
    if (sensor) await motion.stop().catch(() => {})
  }
  if (!samples.length) throw Error('Nenhuma amostra recebida.')
  if (withMotion && !samples.some(s=>s.acceleration)) {
    session.notes = [session.notes, 'O acelerômetro ficou indisponível. As rotações foram preservadas.'].filter(Boolean).join(' ')
  }
  return session
}

export async function recordRpm(adapter: Adapter, mac: boolean, capture: Capture, useMotion: boolean, checkBcm=false) {
  const conditions: Conditions = { regime:'other',acOn:null }
  if (!mac) return bluetooth(adapter, conditions,
    (c,opts,query,probe) => streamRpm(c,opts,query,useMotion,90000,checkBcm?probe:undefined))(capture)
  const { instance } = await hostState()
  const { signal } = capture
  try {
    await request(instance,'connect',signal,{reader:adapter.id})
    return await streamRpm(capture, conditions, command => {
      encode(command)
      return request(instance,'query',signal,{ command })
    },false,90000,checkBcm ? () => request(instance,'poloBcm') : undefined)
  } finally {
    await request(instance,'close').catch(() => {})
  }
}
