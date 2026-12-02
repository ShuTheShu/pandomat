// The app proper, imported by main.tsx once the locale is active (ADR-128).
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { bootstrapAppState } from '../state/bootstrap'
import { registerServiceWorker } from './pwa'
import { App } from '../ui/App'
import { ErrorBoundary, ErrorScreen } from '../ui/ErrorBoundary'

const container = document.getElementById('root')
if (container === null) {
  throw new Error('Root element #root is missing in index.html')
}

const root = createRoot(container)

// Stored data is loaded and validated before the workspaces render (ADR-026). A failure here is a
// programming error or a broken browser store: show it instead of a blank page.
bootstrapAppState().then(
  () => {
    registerServiceWorker()
    root.render(
      <StrictMode>
        <ErrorBoundary resetKey="app">
          <App />
        </ErrorBoundary>
      </StrictMode>,
    )
  },
  (error: unknown) => {
    console.error('Pandomat: start-up failed', error)
    root.render(<ErrorScreen error={error} canExport={false} />)
  },
)
