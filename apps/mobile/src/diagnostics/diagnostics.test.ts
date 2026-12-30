import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { BleService } from '@capacitor-community/bluetooth-le'
import { captureElm, demoSamples, evaluate, simulator } from './acquisition'
import type { Capture, Progress, Scenario } from './acquisition'
import { elmChannel, findProfile, scanNearby } from './bluetooth'
import { decodeFaults, decodePid, encode } from './protocol'
import type { Command } from './protocol'

const conditions = { regime: 'warm_idle' as const, acOn: false }
const replies: Record<Command, string> = {
  ATI: 'ATI\rELM327 v1.5\r>',
  ATE0: 'ATE0\rOK\r>', ATL0: 'OK', ATH0: 'OK', ATH1: 'OK', ATSP0: 'OK',
  '010C': '410C0C80', '010D': '410D00', '0105': '410582', '0142': '414236B0',
  '0106': '410680', '0107': '410783', ATDPN: 'A6', '03': '43 01 01 71',
}

function context(): Capture {
  return {
    vehicleId: 'polo', signal: new AbortController().signal,
    progress() {}, onConnection() {},
  }
}

test('leitura permite só a lista de comandos fixos, inclusive contra entradas concatenadas', () => {
  for (const invalid of ['04', '08', '2EF190', 'ATSH7E0', '010C\r04', '010D\n', '']) {
    assert.throws(() => encode(invalid as Command))
  }
  assert.equal(new TextDecoder().decode(encode('010C')), '010C\r')
})

test('aceita quadros completos e ignora eco, tráfego de outros PIDs e respostas truncadas', () => {
  for (const raw of ['010C\rSEARCHING...410C1AF8\r>', '7E8 04 41 0C 1A F8 00 00 00', '18DAF110 04 41 0C 1A F8', '7E804410C1AF8']) {
    assert.equal(decodePid('010C', raw), 1726)
  }
  for (const raw of ['NO DATA', '41 0D 02', '41 0C 1A', '10 0A 41 0C 1A F8', '7F 01 11']) {
    assert.equal(decodePid('010C', raw), null)
  }
})

test('distingue lista vazia confirmada de DTC indisponível ou truncado', () => {
  assert.deepEqual(decodeFaults('43 00', true), [])
  assert.deepEqual(decodeFaults('430201710301', true), ['P0171', 'P0301'])
  assert.deepEqual(decodeFaults('43 01 71 03 01 00 00', false), ['P0171', 'P0301'])
  assert.equal(decodeFaults('43 01 71 03', false), null)
  assert.equal(decodeFaults('43 02 01 71', true), null)
  assert.equal(decodeFaults('43 00\r10 0C 43 04 01 71', true), null)
  assert.equal(decodeFaults('NO DATA', true), null)
})

test('a descoberta exige os dois canais e respeita as propriedades do perfil BLE', () => {
  const uuid = (id: string) => '0000' + id + '-0000-1000-8000-00805f9b34fb'
  const defaults = {
    broadcast: false, read: false, write: false, writeWithoutResponse: false,
    notify: false, indicate: false, authenticatedSignedWrites: false,
  }
  const service: BleService = {
    uuid: uuid('FFF0'),
    characteristics: [
      { uuid: uuid('FFF1'), descriptors: [], properties: { ...defaults, notify: true } },
      { uuid: uuid('FFF2'), descriptors: [], properties: { ...defaults, writeWithoutResponse: true } },
    ],
  }
  const profile = findProfile([service])
  assert.equal(profile?.send, uuid('fff2'))
  assert.equal(profile?.withResponse, false)
  assert.equal(findProfile([{ ...service, characteristics: service.characteristics.slice(1) }]), null)
  assert.equal(findProfile([{ ...service, uuid: uuid('1234') }]), null)
})

test('permissão recusada ou rádio desligado impedem o início da busca', async () => {
  const scanner = {
    async initialize() {},
    async isEnabled() { return false },
    async requestLEScan() { assert.fail('Não deveria iniciar a busca') },
    async stopLEScan() {},
  }
  const { signal } = context()
  await assert.rejects(scanNearby(scanner, signal), /Ative o Bluetooth/)
  await assert.rejects(scanNearby({ ...scanner, async initialize() { throw new Error('BLE permission denied') } }, signal), /recusado/)
})

test('canal reúne notificações fragmentadas e fecha consultas pendentes ao desconectar', async () => {
  const channel = elmChannel(context().signal, async () => {})
  const result = channel.query('010C')
  for (const bytes of ['41 0C', ' 1A F8\r', '>']) channel.receive(new DataView(new TextEncoder().encode(bytes).buffer))
  assert.equal(decodePid('010C', await result), 1726)
  const pending = channel.query('010D')
  channel.disconnect()
  await assert.rejects(pending, /perdeu a conexão/)
  await assert.rejects(channel.query('010D'), /perdeu a conexão/)
})

test('um comando sem resposta expira e o próximo não pode consumir o quadro atrasado', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const channel = elmChannel(context().signal, async () => {})
  const pending = channel.query('ATI')
  t.mock.timers.tick(5000)
  await assert.rejects(pending, /demorou/)
  await assert.rejects(channel.query('ATI'), /perdeu a conexão/)
})

test('não cria uma sessão se o dispositivo não se identifica ou a central não responde', async () => {
  const calls: Command[] = []
  await assert.rejects(captureElm(context(), conditions, async command => {
    calls.push(command)
    return 'OTHER'
  }), /não se identificou/)
  assert.deepEqual(calls, ['ATI'])
  const capture = { ...context(), onConnection: () => assert.fail('Sem sinal da central') }
  await assert.rejects(captureElm(capture, conditions, async command => command.startsWith('01') ? 'NO DATA' : replies[command]), /dados válidos/)
})

test('uma queda preserva as medições já recebidas, sem preencher lacunas com simulação', async () => {
  const session = await captureElm(context(), conditions, async command => {
    if (command === '0105') throw new Error('Conexão perdida')
    return replies[command]
  })
  assert.equal(session.mode, 'real')
  assert.equal(session.status, 'interrupted')
  assert.equal(session.samples[0].rpm, 800)
  assert.equal(session.samples[0].coolant_c, undefined)
  assert.equal(session.dtcs, null)
})

test('interrompe a coleta se a central indicar veículo em movimento', async () => {
  const session = await captureElm(context(), conditions, async cmd => cmd === '010D' ? '410D01' : replies[cmd])
  assert.equal(session.status, 'interrupted')
  assert.match(session.notes ?? '', /movimento/)
})

test('avalia as mesmas janelas da API e desconsidera coletas insuficientes', () => {
  const samples = demoSamples('degradacao', 0).map(s => ({ ...s, coolant_c: 109 }))
  const run = (points: typeof samples) => evaluate({ ...conditions, samples: points, dtcs: null })
  assert.deepEqual(run(samples.slice(0, 11)), [])
  assert.deepEqual(run(samples).map(f => f.id), ['LTFT-TREND', 'COOLANT-WINDOW'])
})

test('os três cenários são determinísticos e mantêm a origem fictícia', async () => {
  const demo = async (scenario: Scenario) => {
    const steps: Progress[] = []
    const session = await simulator(scenario)({
      ...context(), progress: p => steps.push(p), onConnection: () => assert.fail('A demo não toca no Bluetooth'),
      record: async () => assert.fail('A demo não usa o microfone'),
    })
    assert.equal(session.vehicleId, 'polo')
    assert.equal(session.mode, 'demo')
    assert.equal(session.samples.length, 40)
    assert.equal(steps.at(-1)?.percent, 100)
    assert.equal(new Set(session.samples.map(s => s.timestamp)).size, 40)
    return session.findings.map(f => f.id)
  }
  const results = await Promise.all([demo('normal'), demo('degradacao'), demo('falha')])
  assert.deepEqual(results, [[], ['LTFT-TREND'], ['DTC-P0171', 'LTFT-TREND']])
})

test('leitor separa resultados completos e parciais com adaptador de bancada simulado', async () => {
  const [complete, partial] = await Promise.all([
    captureElm(context(), conditions, async cmd => replies[cmd]),
    captureElm(context(), conditions, async cmd => cmd === '0107' || cmd === '03' ? 'NO DATA' : replies[cmd]),
  ])
  assert.equal(complete.status, 'complete')
  assert.equal(complete.samples.length, 16)
  assert.equal(complete.samples[0].battery_v, 14)
  assert.deepEqual(complete.dtcs, ['P0171'])
  assert.equal(partial.status, 'partial')
  assert.equal(partial.dtcs, null)
  assert.equal(partial.samples[0].ltft_pct, undefined)
})

const clip = { startedMs: 123, durationMs: 3100, sampleRate: 44100, interrupted: false }

test('inicia o áudio antes do primeiro sensor, para após os códigos e usa o ID da sessão', async () => {
  const events: string[] = []
  let id = ''
  const session = await captureElm({
    ...context(),
    record: async key => {
      id = key
      events.push('start')
      return async keep => { events.push(keep ? 'keep' : 'remove'); return clip }
    },
  }, conditions, async cmd => { events.push(cmd); return replies[cmd] })
  assert.equal(session.id, id)
  assert.equal(session.audio, clip)
  assert.equal(session.samples.length, 16)
  assert.deepEqual(events.slice(0, 7), ['ATI', 'ATE0', 'ATL0', 'ATH0', 'ATSP0', 'start', '010C'])
  assert.deepEqual(events.slice(-3), ['ATDPN', '03', 'keep'])
})

test('leitor inválido não abre o microfone e central sem dados descarta o arquivo', async () => {
  const calls: string[] = []
  const capture: Capture = { ...context(), record: async () => {
    calls.push('start')
    return async keep => { calls.push(keep ? 'keep' : 'remove'); return undefined }
  } }
  await assert.rejects(captureElm(capture, conditions, async () => 'OUTRO'))
  assert.deepEqual(calls, [])
  await assert.rejects(captureElm(capture, conditions, async cmd => cmd.startsWith('01') ? 'NO DATA' : replies[cmd]))
  assert.deepEqual(calls, ['start', 'remove'])
})

test('cancelamento durante a abertura do microfone finaliza sem consultar os sensores', async () => {
  const controller = new AbortController()
  const calls: boolean[] = []
  const capture: Capture = { ...context(), signal: controller.signal, record: async () => {
    controller.abort()
    return async keep => { calls.push(keep); return undefined }
  } }
  await assert.rejects(captureElm(capture, conditions, async cmd => {
    assert.ok(!cmd.startsWith('01'))
    return replies[cmd]
  }), /cancelada/)
  assert.deepEqual(calls, [false])
})

test('com amostra, uma queda preserva o trecho de áudio para a escolha de salvar ou descartar', async () => {
  const stopped: boolean[] = []
  const session = await captureElm({ ...context(), record: async () => async keep => {
    stopped.push(keep)
    return { ...clip, interrupted: true }
  } }, conditions, async cmd => {
    if (cmd === '0105') throw Error('Queda de BLE')
    return replies[cmd]
  })
  assert.deepEqual(stopped, [true])
  assert.ok(session.audio?.interrupted)
  assert.equal(session.status, 'interrupted')
  assert.equal(session.samples[0].rpm, 800)
})

test('falhas no microfone ou no fechamento preservam a telemetria e sinalizam áudio ausente', async () => {
  for (const failOpen of [true, false]) {
    const session = await captureElm({ ...context(), record: async () => {
      if (failOpen) throw Error('Microfone em uso')
      return async () => { throw Error('Sem espaço') }
    } }, conditions, async cmd => cmd === '010D' ? '410D01' : replies[cmd])
    assert.equal(session.samples[0].rpm, 800)
    assert.equal(session.audio, undefined)
    assert.ok(session.audioUnavailable)
  }
})
