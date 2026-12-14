import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://localhost:5184'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: true,
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    channel: process.env.TAVERNUM_BROWSER_CHANNEL,
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'pnpm dev --mode e2e --port 5184 --bypass-lock',
    url: baseURL,
    env: { VITE_ENABLE_MOCKS: 'true', VITE_API_URL: '/api/v1' },
  },
})
