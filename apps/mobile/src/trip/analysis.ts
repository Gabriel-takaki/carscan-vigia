export const metrics = {
  speed: ['Velocidade', 'km/h', 0], rpm: ['Rotação', 'rpm', 0], load: ['Carga do motor', '%', 1],
  coolant: ['Arrefecimento', '°C', 0], volts: ['Tensão da ECU', 'V', 2],
  shortTrim: ['Ajuste curto B1', '%', 1], longTrim: ['Ajuste longo B1', '%', 1],
  intake: ['Ar de admissão', '°C', 0], pressure: ['Pressão MAP', 'kPa', 0],
  throttle: ['Borboleta', '%', 1], flow: ['Vazão', 'L/h', 1],
  gps: ['Velocidade GPS', 'km/h', 1], altitude: ['Altitude GPS', 'm', 0],
  motion: ['Movimento', 'm/s²', 2],
} as const
export type Key = keyof typeof metrics
export const keys = Object.keys(metrics) as Key[]
export type Point = [ms: number, value: number, segment: number]
export type Series = Partial<Record<Key,Point[]>>
export type Trip = {
  id: string; label: string; vehicle: string; start: number; duration: number
  count: number; background: number; drops: number; gps: boolean; obd: boolean
  status: 'recording'|'interrupted'|'finished'
}

export const fmt = (v: number, decimals = 0) => v.toLocaleString('pt-BR', { maximumFractionDigits: decimals, minimumFractionDigits: decimals })
export const valueText = (key: Key, value: number) => fmt(value,metrics[key][2]) + ' ' + metrics[key][1]
export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2,'0')).join(':')
}

export function parseChunk(series: Series, csv: string) {
  for (const line of csv.split('\n')) {
    const fields = line.split(',')
    if (fields.length !== 6 || fields.some(s=>!s.trim())) continue
    const [time, rawKey, rawValue, source, rawSegment, bg] = fields
    const key = rawKey as Key
    const ms = Number(time), v = Number(rawValue), segment = Number(rawSegment)
    if (!keys.includes(key) || !Number.isSafeInteger(ms) || ms < 0 || !Number.isFinite(v) ||
        !Number.isSafeInteger(segment) || segment < 0 || !['0','1'].includes(bg)) continue
    if (key === 'motion' ? source !== 'iPhone' : key === 'gps' || key === 'altitude' ?
        source !== 'GPS' : !/^(OBD|[0-7][A-F0-9]{2}|18DA[A-F0-9]{4})$/.test(source)) continue
    const rows = series[key] ??= []
    if (rows.length && rows[rows.length-1][0] > ms) continue
    rows.push([ms, v, segment])
  }
}

export function limits(points: Point[]) {
  let min = Infinity, max = -Infinity, peak = 0
  for (const [time, v] of points) {
    if (v > max) { max = v; peak = time }
    min = Math.min(min,v)
  }
  return { min, max, peak }
}

// Integrate only contiguous readings from the selected speed source.
export function distance(points: Point[]) {
  let covered = 0, integral = 0, gaps = 0
  for (let i = 1; i < points.length; i++) {
    const [ms,v,section] = points[i], [last,prev,segment] = points[i-1]
    const dt = ms - last
    if (dt > 4000 || section !== segment) { gaps++; continue }
    if (dt <= 0) continue
    integral += dt * (v + prev) / 2
    covered += dt
  }
  return { covered, gaps, km: covered ? integral/3600000 : null, mean: covered ? integral/covered : null }
}

type Bucket = { ms: number; signals: Partial<Record<Key,number>> }
const median = (values: number[]) => {
  const sorted = [...values].sort((a,b)=>a-b)
  const mid = Math.floor(sorted.length/2)
  return (sorted[mid] + sorted[sorted.length-1-mid]) / 2
}

// Reject sparse 20 s windows and windows split by an interruption.
function windows(series: Series, speed: Key) {
  const buckets = new Map<number, Series>()
  for (const key of keys) for (const p of series[key] ?? []) {
    const ms = Math.floor(p[0]/20000)*20000
    let group = buckets.get(ms)
    if (!group) { group = {}; buckets.set(ms,group) }
    const rows = group[key] ??= []
    rows.push(p)
  }
  const out: Bucket[] = []
  for (const [ms,group] of buckets) {
    const speeds = group[speed] ?? []
    if (speeds.length < 6 || distance(speeds).covered < 14000 || distance(speeds).gaps) continue
    const signals: Bucket['signals'] = {}
    for (const key of keys) {
      const pts = group[key]
      if (pts && pts.length >= 3 && pts[pts.length-1][0] - pts[0][0] >= 8000 &&
          pts.every(p => p[2] === speeds[0][2])) signals[key] = median(pts.map(p=>p[1]))
    }
    out.push({ms, signals})
  }
  return out
}

// Leave-one-window-out k-NN regression with robust residuals. The floors are noise
// scales for ranking differences within this trip, never manufacturer fault limits.
const targets = {
  rpm: [150, 'Uma troca de marcha ou subida pode mudar a rotação. Confira se a diferença se repete em condições semelhantes.'],
  load: [6, 'Inclinação da pista e aceleração mudam a carga. Compare com o trecho anterior.'],
  volts: [0.18, 'A tensão da central pode variar com os consumidores elétricos. Se houver aviso no painel, peça uma avaliação do sistema de carga.'],
  coolant: [3, 'Confira a fase de aquecimento e a evolução da temperatura nos minutos seguintes.'],
  shortTrim: [3, 'O ajuste rápido muda com a demanda do motor. Compare com o ajuste longo antes de investigar a mistura.'],
  longTrim: [2, 'Se o desvio do ajuste longo persistir em outros trajetos, peça uma avaliação da admissão e da alimentação.'],
  motion: [0.3, 'O movimento é do telefone. Piso e fixação do suporte podem explicar essa variação.'],
} as const
type Target = keyof typeof targets
type Finding = { key: Target; ms: number; measured: number; expected: number; score: number; note: string }

export function analyze(series: Series, obd: boolean) {
  const speed = obd ? 'speed' : 'gps'
  const groups = windows(series,speed)
  const best = new Map<Target,Finding>()
  let comparisons = 0
  if (groups.length >= 12) for (const a of groups) {
    for (const key of Object.keys(targets) as Target[]) {
      const measured = a.signals[key]
      if (measured == null || (key !== 'motion' && (!a.signals.rpm || a.ms < 60000))) continue
      const nearby: {distance:number; value:number}[] = []
      for (const b of groups) {
        const value = b.signals[key]
        if (value == null || Math.abs(a.ms-b.ms) < 40000 || (key !== 'motion' && (!b.signals.rpm || b.ms < 60000))) continue
        const dv = Math.abs(a.signals[speed]! - b.signals[speed]!)
        if (dv > 12) continue
        let d = (dv/8)**2
        for (const [context,scale] of [['rpm',500],['load',18]] as const) {
          if (key === context || a.signals[context] == null) continue
          const v = b.signals[context]
          if (v == null) { d = Infinity; break }
          d += ((a.signals[context]! - v) / scale)**2
        }
        if (d <= 4) nearby.push({distance:d,value})
      }
      if (nearby.length < 7) continue
      comparisons++
      const refs = nearby.sort((a,b) => a.distance-b.distance).slice(0,11).map(p=>p.value)
      const expected = median(refs)
      const [floor,note] = targets[key]
      const mad = median(refs.map(v=>Math.abs(v-expected)))
      const score = Math.abs(measured-expected) / Math.max(floor,1.4826*mad)
      if (score >= 3.5 && score > (best.get(key)?.score ?? 0)) best.set(key,{key,ms:a.ms,measured,expected,score,note})
    }
  }
  const findings = [...best.values()].sort((a,b)=>b.score-a.score).slice(0,3)
  return { speed: speed as 'gps'|'speed', ...distance(series[speed] ?? []), windows: groups.length, findings, comparisons }
}
