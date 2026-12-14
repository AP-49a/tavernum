import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  cacheDir: mode === 'e2e' ? 'node_modules/.vite-e2e' : undefined,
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
  server: { port: 5174, strictPort: true },
  preview: { port: 5174, strictPort: true },
}))
