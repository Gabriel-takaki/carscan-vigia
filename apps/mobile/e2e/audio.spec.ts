import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

// Simulate the native boundary only. Never request microphone or Bluetooth access in the browser.
async function setupPhone(page: Page) {
  await page.addInitScript(() => {
    const plugins: Record<string, string> = {
      EngineAudio: 'authorize begin finish',
      VigiaMotion: 'environment start sample stop',
      BluetoothLe: 'initialize isEnabled requestLEScan stopLEScan connect getServices startNotifications write stopNotifications disconnect',
      CapacitorSQLite: 'checkConnectionsConsistency createConnection open execute query executeSet',
      Filesystem: 'getUri readdir deleteFile readFile',
      Haptics: 'impact',
    }
    const callbacks = new Map<string, (arg: unknown) => void>()
    const uuid = (id: string) => '0000' + id + '-0000-1000-8000-00805f9b34fb'
    const responses: Record<string, string> = {
      ATI: 'ELM327 v1.5', '010C': '410C0C80', '010D': '410D00', '0105': '410582',
      '0142': '414236B0', '0106': '410680', '0107': '410783', ATDPN: 'A6', '03': '4300',
    }
    const canResponses: Record<string,string> = {
      '010C': '7E9 04 41 0C 0C 84\r7E8 04 41 0C 0C 80',
      '010D': '7E9 03 41 0D 00\r7E8 03 41 0D 00',
      '0142': '7E9 04 41 42 30 00\r7E8 04 41 42 36 B0',
      '0105': '7E8 03 41 05 82', '0106': '7E8 03 41 06 80', '0107': '7E8 03 41 07 83',
    }
    let headers = false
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
          if (plugin === 'VigiaMotion') {
            if (name === 'environment') return { simulator: false, openPanel: false }
            if (name === 'start') return { available: true }
            if (name === 'sample') return { x: 0, y: 0.3, z: 0.4 }
            if (name === 'stop') sessionStorage.setItem('motionStopped','yes')
            return {}
          }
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
          if (name === 'readFile') return { data: sessionStorage.getItem('testRecording') ?? '' }
          if (name === 'isEnabled') return { value: true }
          if (name === 'requestLEScan') callbacks.get('onScanResult')!({ device: { deviceId: 'mock', name: 'ELM teste' } })
          if (name === 'getServices') return { services: [{ uuid: uuid('fff0'), characteristics: [
            { uuid: uuid('fff1'), properties: { notify: true } }, { uuid: uuid('fff2'), properties: { write: true } },
          ] }] }
          if (name === 'write') {
            const cmd = args.value.match(/../g)!.map(hex => String.fromCharCode(parseInt(hex, 16))).join('').trim()
            if (cmd === 'ATH1' || cmd === 'ATH0') headers = cmd === 'ATH1'
            const reply = (headers ? canResponses[cmd] : undefined) ?? responses[cmd] ?? 'OK'
            const value = Array.from(reply + '>').map(v => v.charCodeAt(0).toString(16).padStart(2,'0')).join('')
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
}

test('ponte simulada do iPhone · permissão, teste, áudio com OBD2 e reabertura', async ({ page }) => {
  await setupPhone(page)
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

test('rotação e aceleração do iPhone · registro real isolado dos check-ups', async ({ page }) => {
  await setupPhone(page)
  const click = (name: string | RegExp) => page.getByRole('button', { name }).first().click()
  await click('Conta-giros ao vivo')
  await expect(page.getByRole('button',{name:'Buscar leitor BLE'})).toBeDisabled()
  await page.getByRole('checkbox', { name: /estacionado/ }).check()
  await page.getByRole('checkbox', { name: /acelerômetro/ }).check()
  await click('Buscar leitor BLE')
  await click(/Iniciar · ELM teste/)
  await expect(page.getByText('0,50 m/s²')).toBeVisible()
  await expect(page.locator('.mixture .rpm-values')).toContainText('2,34%')
  await expect(page.locator('.mixture')).toContainText('CAN 7E8')
  await expect(page.locator('.electric-v')).toContainText('14,000 V')
  await expect(page.getByRole('img',{name:'Rotação em rpm: 800'})).toBeVisible()
  await click('Parar e salvar')
  await expect(page.getByText('Registro salvo')).toBeVisible()
  const result = await page.evaluate(() => ({ ...sessionStorage }))
  const [saved] = JSON.parse(result.rows)
  expect(saved.key).toMatch(/^rpm:/)
  expect(result.motionStopped).toBe('yes')
  expect(JSON.parse(saved.payload).samples[0].rpmSource).toBe('7E8')
  expect(JSON.parse(saved.payload).samples[0].acceleration).toEqual({x:0,y:0.3,z:0.4})
  await page.reload()
  await expect(page.getByText('Primeiro check-up pendente')).toBeVisible()
  await click('Conta-giros ao vivo')
  await click(/Pico 800 rpm/)
  await expect(page.getByText('0,50 m/s²')).toBeVisible()
  await page.getByText('Ver medições da mistura').click()
  await expect(page.locator('.mixture tbody')).toContainText('2,34375%')
})

test('correia · arquivo, modelo e marcação manual com áudio local opcional', async ({page},info)=>{
  const path=process.env.VIGIA_AUDIO_TEST
  test.skip(!path,'Forneça um áudio de teste local via VIGIA_AUDIO_TEST')
  await setupPhone(page)
  const click=(name:string|RegExp)=>page.getByRole('button',{name}).first().click()
  await click('Analisar som da correia')
  await page.locator('input[type=file]').setInputFiles(path!)
  await expect(page.locator('.belt-review')).toBeVisible({timeout:12000})
  await expect(page.locator('.belt-stage')).toBeVisible()
  await expect(page.locator('.belt-stage canvas, .belt-stage svg[role=img]')).toBeVisible()
  await page.locator('.belt-review').scrollIntoViewIfNeeded()
  console.log(info.project.name,await page.locator('.belt-review h2').innerText(), '3D',await page.locator('.belt-stage canvas').count())
  if(process.env.VIGIA_AUDIO_EXPECT)await expect(page.locator('.belt-review h2')).toHaveText(process.env.VIGIA_AUDIO_EXPECT)
  if(process.env.VIGIA_AUDIO_EXPECT==='Tom agudo sustentado') {
    await expect(page.locator('.belt-key .marked')).toBeVisible()
    await expect(page.locator('.belt-feature')).toBeVisible()
    console.log(info.project.name,await page.locator('.belt-feature').innerText())
  }
  if(process.env.VIGIA_AUDIO_SHOTS)await page.locator('.belt-review').screenshot({path:'ios/DerivedData/belt-'+info.project.name+'.png'})
  await click('Marcar dano visto em inspeção')
  await page.getByLabel('Posição do trecho').fill('24')
  await click('Confirmar observação visual')
  await expect(page.getByText(/Trecho indicado por você/)).toBeVisible()
  if(process.env.VIGIA_AUDIO_SHOTS)await page.locator('.belt-stage').screenshot({path:'ios/DerivedData/belt-mark-'+info.project.name+'.png'})
  await click('Remover marcação')
  await expect(page.getByText('Marcar dano visto em inspeção')).toBeVisible()
  await expect(page.getByText('O que fazer')).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  // Exercise the native boundary using the same supplied input only.
  const bytes=await readFile(path!)
  await page.evaluate(data=>{
    sessionStorage.setItem('allow','yes')
    sessionStorage.setItem('testRecording',data)
  },bytes.toString('base64'))
  await page.getByRole('checkbox',{name:/estacionado/}).check()
  await click(/Gravar som · 12 s/)
  await click(/Parar e analisar/)
  await expect(page.locator('.belt-review')).toBeVisible()
  await click('Marcar dano visto em inspeção')
  await click('Confirmar observação visual')
  await expect(page.getByText('Observação salva com o áudio.')).toBeVisible()
})
