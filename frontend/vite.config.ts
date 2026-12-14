import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxy = { '/api/v1': env.BACKEND_PROXY_TARGET || 'http://127.0.0.1:3000' }
  return {
    cacheDir: ['e2e', 'live-test'].includes(mode) ? 'node_modules/.vite-' + mode : undefined,
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'tavernum-demo-worker',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use('/mockServiceWorker.js', (_request, response) => {
            response.setHeader('Content-Type', 'application/javascript; charset=utf-8')
            response.end(readFileSync(new URL('./src/mocks/mockServiceWorker.js', import.meta.url)))
          })
        },
      },
    ],
    server: { port: 5174, strictPort: true, proxy },
    preview: { port: 5174, strictPort: true, proxy },
  }
})
