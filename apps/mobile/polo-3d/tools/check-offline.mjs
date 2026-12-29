import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const url = pathToFileURL('dist-polo/VIGIA-Polo-3D.html').href
const entries = JSON.parse(await readFile('dist-polo/pecas.json', 'utf8'))
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const errors = []
  const page = await browser.newPage({ offline: true, acceptDownloads: true, viewport: { width: 1360, height: 870 } })
  page.setDefaultTimeout(10000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
  const button = name => page.getByRole('button', { name, exact: true })
  await page.goto(url)
  await page.locator('.pc-item').first().waitFor()
  assert.equal(await page.locator('.pc-item').count(), entries.length)
  for (const label of ['Giro automático', 'Pausar', 'Aproximar', 'Afastar', 'Restaurar vista da peça']) {
    await button(label).click()
  }
  const search = page.getByRole('searchbox')
  await search.fill('alternador')
  await page.locator('.pc-item').filter({ hasText: /^Alternador/ }).click()
  assert.equal(await page.locator('.pc-info h1').innerText(), 'Alternador')
  const [download] = await Promise.all([page.waitForEvent('download'), button('Baixar GLB').click()])
  assert.equal(download.suggestedFilename(), 'alternador.glb')
  const bytes = await readFile(await download.path())
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  await search.fill('sem-resultado-xyz')
  await button('Ver todas as peças').click()
  await page.setViewportSize({ width: 320, height: 568 })
  await page.locator('.pc-pick').click()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await button('Voltar à peça').click()
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : context.call(this, type, ...args)
    }
  })
  await page.goto(url + '?preview#bico-injetor')
  await page.getByText('Prévia estática', { exact: false }).waitFor()
  await page.locator('.pc-stage .pc-thumb').waitFor()
  assert.ok(await page.locator('.pc-info h1').innerText().then(name => /injetor/i.test(name)))
  assert.deepEqual(errors, [])
  console.log('Visualizador offline verificado, incluindo download GLB e prévia sem WebGL.')
} finally {
  await browser.close()
}
