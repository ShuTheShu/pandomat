import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { bootstrapAppState } from '../state/bootstrap'
import { registerServiceWorker } from './pwa'
import { App } from '../ui/App'
import '../ui/styles/tokens.css'
import '../ui/styles/base.css'
import '../ui/styles/controls.css'

const container = document.getElementById('root')
if (container === null) {
  throw new Error('Root element #root is missing in index.html')
}

// Stored data is loaded and validated before the workspaces render (ADR-026).
void bootstrapAppState().then(() => {
  registerServiceWorker()
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
