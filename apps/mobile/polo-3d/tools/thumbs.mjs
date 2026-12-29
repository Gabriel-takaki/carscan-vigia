import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { build } from 'vite'

const result = await build({ configFile: false, logLevel: 'warn', build: {
  write: false, lib: { entry: 'polo-3d/tools/contact-sheet.ts', formats: ['iife'], name: 'Polo' },
}})
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  await page.addScriptTag({ content: result[0].output[0].code })
  const { image, index } = await page.evaluate(() => window.Polo.sheet())
  if (!image.startsWith('data:image/webp;base64,')) throw Error('WebP indisponível')
  await writeFile('polo-3d/pecas.webp', Buffer.from(image.split(',')[1], 'base64'))
  await writeFile('polo-3d/pecas.json', JSON.stringify(index, null, 2) + '\n')
  console.log('Miniaturas 3D verificadas:', index.ids.length)
} finally {
  await browser.close()
}
