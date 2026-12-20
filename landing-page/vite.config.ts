import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const { VITE_SITE_ORIGIN } = loadEnv(mode, process.cwd(), 'VITE_')
  const origin = VITE_SITE_ORIGIN ? new URL(VITE_SITE_ORIGIN) : null
  if (origin && (!['http:', 'https:'].includes(origin.protocol) || origin.origin !== VITE_SITE_ORIGIN.replace(/\/$/, ''))) {
    throw new Error('VITE_SITE_ORIGIN must be an HTTP or HTTPS origin without a path.')
  }
  const preview = origin ? new URL('/tavernum-preview.png', origin).href : '/tavernum-preview.png'
  return {
    plugins: [react(), tailwindcss(), {
      name: 'tavernum-social-preview',
      transformIndexHtml: (html) => ({
        html: html.replace('__TAVERNUM_PREVIEW_IMAGE__', preview),
        tags: [
          { tag: 'meta', attrs: { name: 'twitter:image', content: preview }, injectTo: 'head' },
          ...(origin ? [{ tag: 'meta', attrs: { property: 'og:url', content: origin.origin + '/' }, injectTo: 'head' as const }] : []),
        ],
      }),
    }],
    server: { port: 5173, strictPort: true },
    preview: { port: 5173, strictPort: true },
  }
})
