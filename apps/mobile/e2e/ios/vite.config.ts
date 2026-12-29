import { copyFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const destination = 'ios/App/App/public/verification'
export default defineConfig({
  root: 'e2e/ios',
  publicDir: '../../public',
  plugins: [react(), {
    name: 'reopen-after-first-launch',
    closeBundle() {
      copyFileSync(destination + '/index.html', destination + '/reopen.html')
    },
  }],
  build: { outDir: '../../' + destination, emptyOutDir: true, target: 'safari15' },
})
