import { expect, test } from '@playwright/test'

// Simulate the native boundary only. Never request microphone or Bluetooth access in the browser.
test('ponte simulada do iPhone · permissão, teste, áudio com OBD2 e reabertura', async ({ page }) => {
  await page.addInitScript(() => {
    const plugins: Record<string, string> = {
      EngineAudio: 'authorize begin finish',
      BluetoothLe: 'initialize isEnabled requestLEScan stopLEScan connect getServices startNotifications write stopNotifications disconnect',
      CapacitorSQLite: 'checkConnectionsConsistency createConnection open execute query executeSet',
      Filesystem: 'getUri readdir deleteFile',
      Haptics: 'impact',
    }
    const callbacks = new Map<string, (arg: unknown) => void>()
    const uuid = (id: string) => '0000' + id + '-0000-1000-8000-00805f9b34fb'
    const responses: Record<string, string> = {
      ATI: 'ELM327 v1.5', '010C': '410C0C80', '010D': '410D00', '0105': '410582',
      '0142': '414236B0', '0106': '410680', '0107': '410783', ATDPN: 'A6', '03': '4300',
    }
    const car = { id: 'a', make: 'VW', model: 'Polo', year: 2026, engine: '1.0', fuel: 'Flex',
      mileage: 12000, survey: { symptoms: [] }, onboardingStep: -1, usage: 'normal', createdAt: new Date().toISOString() }
    Object.assign(window, {
      CapacitorCustomPlatform: { name: 'ios' },
      Capacitor: {
        PluginHeaders: Object.entries(plugins).map(([name, methods]) => ({
          name, methods: [...methods.split(' ').map(method => ({ name: method, rtype: 'promise' })),
            { name: 'addListener', rtype: 'callback' }, { name: 'removeListener', rtype: 'promise' }],
        })),
        nativeCallback(_plugin: string, _method: string, args: { eventName: string }, cb: (arg: unknown) => void) {
          callbacks.set(args.eventName, cb)
          return args.eventName
        },
        async nativePromise(plugin: string, name: string, args: {
          value: string; id: string; path: string; preview: boolean; keep: boolean; eventName: string
          set: { values: [string, string] }[]
        }) {
          if (name === 'removeListener') callbacks.delete(args.eventName)
          if (name === 'checkConnectionsConsistency') return { result: true }
          if (name === 'query') return { values: [
            { key: 'vehicle:a', payload: JSON.stringify(car) },
            { key: 'selectedId', payload: JSON.stringify('a') },
            ...JSON.parse(sessionStorage.getItem('rows') || '[]'),
          ] }
          if (name === 'executeSet') {
            sessionStorage.setItem('rows', JSON.stringify(args.set.map(({ values }) => ({ key: values[0], payload: values[1] }))))
            return { changes: { changes: 1 } }
          }
          if (name === 'readdir') return { files: [] }
          if (name === 'isEnabled') return { value: true }
          if (name === 'requestLEScan') callbacks.get('onScanResult')!({ device: { deviceId: 'mock', name: 'ELM teste' } })
          if (name === 'getServices') return { services: [{ uuid: uuid('fff0'), characteristics: [
            { uuid: uuid('fff1'), properties: { notify: true } }, { uuid: uuid('fff2'), properties: { write: true } },
          ] }] }
          if (name === 'write') {
            const cmd = args.value.match(/../g)!.map(hex => String.fromCharCode(parseInt(hex, 16))).join('').trim()
            const value = Array.from((responses[cmd] ?? 'OK') + '>').map(v => v.charCodeAt(0).toString(16)).join('')
            callbacks.get(['notification', 'mock', uuid('fff0'), uuid('fff1')].join('|'))!({ value })
          }
          if (plugin === 'EngineAudio') {
            if (name === 'authorize') return { allowed: sessionStorage.getItem('allow') === 'yes' }
            if (name === 'begin') sessionStorage.setItem(args.preview ? 'preview' : 'record', args.id)
            if (name === 'finish' && args.keep) return { startedMs: Date.now() - 3200, durationMs: 3200, sampleRate: 44100, interrupted: false }
          }
          if (name === 'deleteFile') sessionStorage.setItem('removed', args.path)
          if (name === 'getUri') {
            sessionStorage.setItem('played', args.path)
            // One silent PCM sample, sufficient for a local media control.
            return { uri: 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==' }
          }
          return {}
        },
      },
    })
  })
  page.on('pageerror', error => { throw error })
  await page.goto('/')
  const click = (name: string | RegExp) => page.getByRole('button', { name }).first().click({ timeout: 12000 })
  await click('Fazer check-up')
  await click(/^Leitura OBD2/)
  await click('Testar microfone')
  await expect(page.getByRole('alert')).toContainText('Permita o microfone')
  await page.evaluate(() => sessionStorage.setItem('allow', 'yes'))
  await click('Testar microfone')
  await expect(page.getByLabel('Ouvir teste do microfone')).toBeVisible({ timeout: 7500 })
  await page.getByRole('checkbox', { name: /estacionado/ }).check()
  await click('Buscar adaptador BLE')
  await click(/ELM teste/)
  await expect(page.getByText('Gravando', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Ouvir som do motor')).toBeVisible({ timeout: 8500 })
  await expect(page.getByText(/3,2 s/)).toBeVisible()
  await page.reload()
  await click('Histórico')
  await click(/Com áudio/)
  await expect(page.getByLabel('Ouvir som do motor')).toBeVisible()
  const result = await page.evaluate(() => ({ ...sessionStorage }))
  const session = JSON.parse(JSON.parse(result.rows)[0].payload)
  expect(session.id).toBe(result.record)
  expect(session.samples).toHaveLength(16)
  expect(session.audio.durationMs).toBe(3200)
  expect(result.played).toBe('VigiaAudio/' + session.id + '.m4a')
  expect(result.removed).toBe('VigiaAudio/' + result.preview + '.m4a')
})
