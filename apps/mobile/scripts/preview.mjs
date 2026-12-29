import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { build } from 'vite'

// Private Wi-Fi preview only. Nothing from the workspace or the Mac API is served.
const ip = Object.entries(networkInterfaces())
  .filter(([name]) => /^en\d+$/.test(name))
  .flatMap(([, interfaces]) => interfaces)
  .find(n => n.family === 'IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))
if (!ip) throw Error('Conecte o Mac a uma rede Wi-Fi local privada e tente novamente.')

const prefix = '/' + randomBytes(16).toString('hex') + '/'
const { output } = await build({ base: prefix, build: { write: false }, logLevel: 'error' })
const snapshot = new Map([[prefix + 'vigia.webp', await readFile('public/vigia.webp')]])
for (const item of output) {
  snapshot.set(prefix + item.fileName, item.type === 'chunk' ? item.code : item.source)
}
const mime = { '.html': 'text/html', '.woff2': 'font/woff2', '.css': 'text/css', '.webp': 'image/webp', '.js': 'text/javascript' }
const server = createServer((req, res) => {
  const path = req.url === prefix ? prefix + 'index.html' : req.url
  const file = snapshot.get(path)
  if (req.method !== 'GET' || !file || req.headers.host !== host) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, {
    'Content-Type': mime[extname(path)] || 'application/octet-stream',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'self'; connect-src 'none'; object-src 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
  })
  res.end(file)
})
let host
server.listen(0, ip.address, () => {
  host = ip.address + ':' + server.address().port
  console.log('No Safari, na mesma rede Wi-Fi, abra o endereço abaixo. Use dados de teste.')
  const link = 'http://' + host + prefix
  console.log(link)
  spawn('swift', ['scripts/qr.swift', link, 'preview-iphone.png'], { stdio: 'inherit' })
    .on('error', () => console.log('QR indisponível. Use o endereço acima.'))
  console.log('A prévia encerra em 90 minutos. Para parar antes, pressione Ctrl+C.')
  setTimeout(() => server.close(), 90 * 60_000).unref()
})
