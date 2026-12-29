import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4175'
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  workers: 2,
  use: { baseURL, hasTouch: true, isMobile: true, locale: 'pt-BR' },
  projects: [
    { name: 'webkit', use: { browserName: 'webkit', viewport: { width: 390, height: 844 } } },
    { name: 'compact', use: { browserName: 'chromium', viewport: { width: 320, height: 568 } } },
  ],
  webServer: {
    command: 'vite preview --host 127.0.0.1 --port 4175 --strictPort',
    url: baseURL,
  },
})
