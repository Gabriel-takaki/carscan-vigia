import type { Sample } from '../types'

export const signals = {
  '010C': 'rpm',
  '010D': 'speed_kmh',
  '0105': 'coolant_c',
  '0142': 'battery_v',
  '0106': 'stft_pct',
  '0107': 'ltft_pct',
} as const satisfies Record<string, Exclude<keyof Sample, 'timestamp'>>

export type Pid = keyof typeof signals
export const pids = Object.keys(signals) as Pid[]
export const setup = ['ATE0', 'ATL0', 'ATH0', 'ATSP0'] as const
export type Command = Pid | (typeof setup)[number] | 'ATI' | 'ATH1' | 'ATDPN' | '03'
const allowed = new Set<Command>(['ATI', ...setup, ...pids, 'ATH1', 'ATDPN', '03'])

// The only encoder used at the BLE boundary. Never append user input to a command.
export function encode(command: Command): DataView {
  if (!allowed.has(command)) throw new Error('Comando fora da lista de leitura.')
  return new DataView(new TextEncoder().encode(command + '\r').buffer)
}

export function lines(command: Command, reply: string): string[] {
  return reply.toUpperCase().split(/[\r\n>]/)
    .map(line => line.trim().replace(/^SEARCHING\.+\s*/, ''))
    .filter(line => line && line.replace(/\s/g, '') !== command)
}

// Keep the CAN responder ID when present. ELM can omit spaces even within a header.
export function canSource(line: string): string | undefined {
  const explicit = /^([0-7][\dA-F]{2}|[\dA-F]{8})(?:\s*:\s*|\s+)/.exec(line)
  if (explicit) return explicit[1]
  const compact = line.replace(/\s/g, '')
  if (/^18DA[\dA-F]{4}0[1-7]/.test(compact)) return compact.slice(0,8)
  if (compact.length % 2 && /^[0-7][\dA-F]{2}0[1-7]/.test(compact)) return compact.slice(0,3)
}

// Accept headerless ELM replies and complete single CAN frames only.
// Never search inside a payload for a positive response marker.
function payload(line: string): number[] | null {
  const source = canSource(line)
  const raw = line.replace(/\s/g, '')
  const compact = source ? raw.slice(source.length).replace(/^:/, '') : raw
  if (!/^(?:[\dA-F]{2})+$/.test(compact)) return null
  const bytes = compact.match(/../g)!.map(pair => Number.parseInt(pair, 16))
  const length = bytes[0]
  if (length > 0 && length <= 7) {
    return bytes.length > length ? bytes.slice(1, length + 1) : null
  }
  return bytes
}

export function decodePid(pid: Pid, reply: string): number | null {
  const id = Number.parseInt(pid.slice(2), 16)
  const length = pid === '010C' || pid === '0142' ? 4 : 3
  for (const line of lines(pid, reply)) {
    const bytes = payload(line)
    if (!bytes || bytes.length !== length || bytes[0] !== 0x41 || bytes[1] !== id) continue
    const [, , a, b] = bytes
    switch (pid) {
      case '010C': return (a * 256 + b) / 4
      case '010D': return a
      case '0105': return a - 40
      case '0142': return (a * 256 + b) / 1000
      case '0106':
      case '0107': return (a - 128) * 100 / 128
    }
  }
  return null
}

// CAN mode 03 includes a DTC count. Older protocols supply pairs with zero padding.
// A malformed or missing reply must never look like a successful scan with no codes.
export function decodeFaults(reply: string, can: boolean): string[] | null {
  const frames = lines('03', reply)
  if (!frames.length) return null
  const codes = new Set<string>()
  for (const frame of frames) {
    const bytes = payload(frame)
    if (!bytes || bytes[0] !== 0x43 || bytes.length < 2) return null
    const data = bytes.slice(can ? 2 : 1)
    if (data.length % 2 || (can && data.length !== bytes[1] * 2)) return null
    for (let i = 0; i < data.length; i += 2) {
      const a = data[i]
      const b = data[i + 1]
      if (a === 0 && b === 0) {
        if (can) return null
        continue
      }
      const digits = ((a & 0x3f) * 256 + b).toString(16).toUpperCase().padStart(4, '0')
      codes.add('PCBU'[a >> 6] + digits)
    }
  }
  return [...codes]
}
