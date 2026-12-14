import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://localhost:5185'

export default defineConfig({
  testDir: 'tests/live',
  timeout: 45_000,
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    channel: process.env.TAVERNUM_BROWSER_CHANNEL,
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'pnpm dev --mode live-test --port 5185 --bypass-lock',
    url: baseURL,
    env: {
      VITE_ENABLE_MOCKS: 'false',
      VITE_API_URL: '/api/v1',
      BACKEND_PROXY_TARGET: process.env.TAVERNUM_TEST_API_ORIGIN || 'http://127.0.0.1:3000',
    },
  },
})
