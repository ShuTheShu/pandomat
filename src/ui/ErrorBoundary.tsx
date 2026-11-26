// The app boundary for programming errors (coding guidelines §4): an exception while rendering a
// page shows a rescue screen instead of a blank page. The header and navigation stay usable, the
// learner can export a backup, and navigating to another page clears the error.
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { t } from '../i18n'
import { exportBackup } from './backup-export'
import { Icon } from './icons'

interface ErrorScreenProps {
  readonly error: unknown
  /** False while the stores do not exist yet (start-up failure): no backup and no start page. */
  readonly canExport: boolean
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

export function ErrorScreen({ error, canExport }: ErrorScreenProps) {
  return (
    <main className="error-screen" id="main">
      <section className="error-card" role="alert" aria-labelledby="error-screen-title">
        <h1 id="error-screen-title">{t('errorScreen.title')}</h1>
        <p>{t(canExport ? 'errorScreen.text' : 'errorScreen.startText')}</p>
        <div className="error-actions">
          {canExport && (
            <a className="button primary" href="#/">
              {t('errorScreen.home')}
            </a>
          )}
          <button
            type="button"
            className="button"
            onClick={() => {
              window.location.reload()
            }}
          >
            <Icon name="reset" /> {t('errorScreen.reload')}
          </button>
          {canExport && (
            <button
              type="button"
              className="button"
              onClick={() => {
                void exportBackup()
              }}
            >
              <Icon name="download" /> {t('settings.exportBackup')}
            </button>
          )}
        </div>
        <details>
          <summary>{t('errorScreen.details')}</summary>
          <pre className="error-detail">{messageOf(error)}</pre>
        </details>
      </section>
    </main>
  )
}

interface BoundaryProps {
  readonly children: ReactNode
  /** Changes when the page changes (the route); a new page gets a fresh try. */
  readonly resetKey: string
}

interface BoundaryState {
  readonly error: unknown
  readonly failedKey: string | undefined
}

export class ErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { error: undefined, failedKey: undefined }

  static getDerivedStateFromError(error: unknown): Partial<BoundaryState> {
    return { error: error ?? new Error('unknown error') }
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState): Partial<BoundaryState> | null {
    if (state.error === undefined) return null
    // Remember on which page the error happened; leaving that page clears it.
    if (state.failedKey === undefined) return { failedKey: props.resetKey }
    return props.resetKey === state.failedKey ? null : { error: undefined, failedKey: undefined }
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    // Never swallowed: the console keeps the stack for teachers and developers.
    console.error('Panda Garden: page failed to render', error, info.componentStack)
  }

  override render(): ReactNode {
    if (this.state.error !== undefined) return <ErrorScreen error={this.state.error} canExport />
    return this.props.children
  }
}
