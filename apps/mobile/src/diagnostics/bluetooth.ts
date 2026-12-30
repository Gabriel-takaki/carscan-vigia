import { Capacitor } from '@capacitor/core'
import type { BleClientInterface, BleService } from '@capacitor-community/bluetooth-le'
import { captureElm, pause } from './acquisition'
import type { Acquisition, Conditions } from './acquisition'
import { encode, lines } from './protocol'
import type { Command } from './protocol'

export interface Adapter {
  id: string
  name: string
}

const uuid = (short: string) => '0000' + short + '-0000-1000-8000-00805f9b34fb'
const uart = (channel: string) => '6e40000' + channel + '-b5a3-f393-e0a9-e50e24dcca9e'

// These are candidate serial profiles, not evidence of ELM or ECU communication.
const profiles = [
  { service: uuid('fff0'), receive: uuid('fff1'), send: uuid('fff2') },
  { service: uuid('ffe0'), receive: uuid('ffe1'), send: uuid('ffe1') },
  { service: uuid('18f0'), receive: uuid('2af0'), send: uuid('2af1') },
  { service: uart('1'), receive: uart('3'), send: uart('2') },
]

export function findProfile(services: BleService[]) {
  for (const profile of profiles) {
    const service = services.find(item => item.uuid.toLowerCase() === profile.service)
    if (!service) continue
    const input = service.characteristics.find(item => item.uuid.toLowerCase() === profile.receive)?.properties
    const output = service.characteristics.find(item => item.uuid.toLowerCase() === profile.send)?.properties
    if ((input?.notify || input?.indicate) && (output?.write || output?.writeWithoutResponse)) {
      return { ...profile, withResponse: output.write }
    }
  }
  return null
}

export async function scanAdapters(signal: AbortSignal): Promise<Adapter[]> {
  if (Capacitor.getPlatform() !== 'ios') {
    throw new Error('A busca Bluetooth está disponível no app instalado no iPhone. Aqui você pode experimentar a demonstração.')
  }
  const { BleClient } = await import('@capacitor-community/bluetooth-le')
  return scanNearby(BleClient, signal)
}

type Scanner = Pick<BleClientInterface, 'initialize' | 'isEnabled' | 'requestLEScan' | 'stopLEScan'>

export async function scanNearby(client: Scanner, signal: AbortSignal): Promise<Adapter[]> {
  if (signal.aborted) return []
  try {
    await client.initialize()
  } catch (error) {
    if (/permission|denied|unauthorized/i.test(String(error))) {
      throw new Error('Acesso ao Bluetooth recusado. Em Ajustes, abra Privacidade e Segurança → Bluetooth e permita o acesso ao VIGIA.')
    }
    throw new Error('O Bluetooth LE ficou indisponível. Confira os ajustes do iPhone e tente novamente.')
  }
  if (!await client.isEnabled()) throw new Error('Ative o Bluetooth nos Ajustes do iPhone e tente novamente.')
  if (signal.aborted) return []
  const devices = new Map<string, Adapter>()
  try {
    await client.requestLEScan({}, result => {
      const id = result.device.deviceId
      const name = result.localName || result.device.name || ''
      const serial = result.uuids?.some(service => profiles.some(p => p.service === service.toLowerCase()))
      if (serial || /obd|elm|vgate|vlink|icar|veepeak|viecar|carista|konnwei|carlink/i.test(name)) {
        devices.set(id, { id, name: name || 'Adaptador BLE' })
      }
    })
    await pause(5000, signal)
  } catch {
    throw new Error('A busca foi interrompida. Confira o Bluetooth e tente novamente.')
  } finally {
    await client.stopLEScan().catch(() => {})
  }
  return [...devices.values()]
}

// A notification may carry only a fragment. End a query at the ELM prompt,
// never on an arbitrary delay. A lost response ends the entire session.
export function elmChannel(signal: AbortSignal, send: (value: DataView) => Promise<void>) {
  let pending: { receive: (part: string) => void; fail: (reason: string) => void } | undefined
  let disconnected = false
  function disconnect() {
    disconnected = true
    pending?.fail('O adaptador perdeu a conexão. Confira se está ligado e tente novamente.')
  }
  function receive(value: DataView) {
    if (pending) pending.receive(new TextDecoder().decode(value))
  }
  function exchange(bytes: DataView, timeoutMs: number, cancellable=true): Promise<string> {
    if (cancellable && signal.aborted) return Promise.reject(new Error('Coleta interrompida.'))
    if (disconnected) return Promise.reject(new Error('O adaptador perdeu a conexão.'))
    if (pending) return Promise.reject(new Error('A consulta anterior ainda está em andamento.'))
    return new Promise((resolve, reject) => {
      let buffer = ''
      const timeout = setTimeout(() => fail('O adaptador demorou para responder. Verifique a conexão e a ignição.'),timeoutMs)
      function clear() {
        pending = undefined
        clearTimeout(timeout)
        signal.removeEventListener('abort', cancel)
      }
      function cancel() {
        fail('Coleta interrompida.')
      }
      function fail(message: string) {
        if (pending?.fail !== fail) return
        clear()
        disconnected = true
        reject(new Error(message))
      }
      pending = {
        fail,
        receive(part) {
          buffer += part
          if (buffer.length > 4096) {
            fail('O adaptador enviou uma resposta inválida.')
          } else if (buffer.includes('>')) {
            clear()
            resolve(buffer.split('>')[0])
          }
        },
      }
      if (cancellable) signal.addEventListener('abort', cancel, { once: true })
      send(bytes).catch(() => fail('Falha ao consultar o adaptador. Confira o Bluetooth e tente novamente.'))
    })
  }
  function query(command: Command) {
    return exchange(encode(command), command === '010C' || command === '010D' ? 12000 : 4500)
  }
  // A single optional operation, never a user-supplied address, payload or command.
  async function poloBcm() {
    const protocol=lines('ATDPN',await query('ATDPN'))
    if (protocol.length!==1 || !/^A?6$/.test(protocol[0])) return 'PROTOCOL'
    const rows=lines('010D',await query('010D')).map(row=>row.replace(/\s/g,''))
    if(!rows.includes('7E803410D00') || !rows.every(r=>/^7E[89]03410D00$/.test(r))) {
      throw Error('O BCM exige o Polo parado e a velocidade confirmada pelas centrais.')
    }
    function fixed(cmd:'ATCRA778'|'ATSH70E'|'190109'|'ATSH7DF'|'ATCRA') {
      return exchange(new DataView(new TextEncoder().encode(cmd+'\r').buffer),4500,false)
    }
    if(signal.aborted) throw Error('Consulta cancelada.')
    if((await fixed('ATCRA778')).trim()!=='OK') return 'FILTER'
    try {
      if(signal.aborted || (await fixed('ATSH70E')).trim()!=='OK') return 'HEADER'
      return signal.aborted?'':await fixed('190109')
    } finally {
      const header=await fixed('ATSH7DF').catch(()=>'')
      const filter=await fixed('ATCRA').catch(()=>'')
      if(header.trim()!=='OK' || filter.trim()!=='OK') {
        throw Error('O leitor não confirmou o retorno ao OBD2. Reinicie o adaptador antes de continuar.')
      }
    }
  }
  return { query, receive, disconnect, poloBcm }
}

type Run = (...args:[...Parameters<typeof captureElm>, () => Promise<string>]) => ReturnType<typeof captureElm>
export function bluetooth(adapter: Adapter, conditions: Conditions, run: Run = captureElm): Acquisition {
  return async capture => {
    const { BleClient } = await import('@capacitor-community/bluetooth-le')
    const { id } = adapter
    const { signal, progress, onConnection } = capture
    let channel: ReturnType<typeof elmChannel> | undefined
    let profile: ReturnType<typeof findProfile> = null
    let lost = false
    function connectionLost() {
      lost = true
      channel?.disconnect()
      onConnection(false)
    }
    if (signal.aborted) throw new Error('Coleta interrompida.')
    progress({ stage: 'connecting', count: 0, percent: 3 })
    try {
      try {
        await BleClient.connect(id, connectionLost, { timeout: 10000 })
        profile = findProfile(await BleClient.getServices(id))
      } catch {
        throw new Error('Falha ao conectar. Aproxime o iPhone do adaptador e feche outros apps que estejam usando o OBD2.')
      }
      if (!profile) throw new Error('Este dispositivo não oferece um dos perfis BLE compatíveis. Verifique o modelo do adaptador.')
      if (signal.aborted || lost) throw new Error('A conexão foi interrompida.')
      progress({ stage: 'adapter', count: 0, percent: 9 })
      const { service, send, receive, withResponse } = profile
      channel = elmChannel(signal, data => withResponse
        ? BleClient.write(id, service, send, data, { timeout: 3500 })
        : BleClient.writeWithoutResponse(id, service, send, data, { timeout: 3500 }))
      try {
        await BleClient.startNotifications(id, service, receive, channel.receive, { timeout: 5000 })
      } catch {
        throw new Error('O adaptador não abriu o canal de respostas. Confira a compatibilidade Bluetooth LE.')
      }
      return await run(capture, conditions, channel.query, channel.poloBcm)
    } finally {
      onConnection(false)
      if (channel && profile) await BleClient.stopNotifications(id, profile.service, profile.receive).catch(() => {})
      await BleClient.disconnect(id).catch(() => {})
    }
  }
}
