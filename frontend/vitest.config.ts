import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/unit/**/*.{test,spec}.ts', 'tests/integration/**/*.{test,spec}.{ts,tsx}'],
    env: { VITE_API_URL: 'http://tavernum.test/api/v1' },
  },
})
