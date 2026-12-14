import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './theme.css'
import './styles/workspace.css'
import App from './app/App'
import { demoEnabled } from './services/mode'

const root = createRoot(document.getElementById('root')!)

async function start() {
  if (import.meta.env.DEV && demoEnabled) {
    const { worker } = await import('./mocks/browser')
    await worker.start({ onUnhandledRequest: 'bypass', serviceWorker: { url: '/mockServiceWorker.js' } })
  }
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void start().catch(() => {
  root.render(
    <main className="app-message">
      <h1>Could not start the local demo.</h1>
      <p>Check the development browser and reload to try again.</p>
    </main>,
  )
})
