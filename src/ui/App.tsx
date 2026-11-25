import { lazy, Suspense, useEffect } from 'react'
import { t } from '../i18n'
import { formatRoute } from '../state/navigation'
import { useNavigation } from '../state/hooks'
import { HomePage } from './HomePage'

// PixiJS and React Flow are only loaded when the sandbox is opened.
const SandboxPage = lazy(() => import('./sandbox/SandboxPage').then((m) => ({ default: m.SandboxPage })))

export function App() {
  const route = useNavigation((s) => s.route)
  const unknownRoute = useNavigation((s) => s.unknownRoute)
  useEffect(() => {
    document.title = route.area === 'home' ? t('app.title') : `${t('sandbox.heading')} – ${t('app.title')}`
  }, [route.area])
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div>
            <p className="app-title">{t('app.title')}</p>
            <p className="app-tagline">{t('app.tagline')}</p>
          </div>
          <nav aria-label={t('app.mainNavigation')}>
            <ul className="main-nav">
              <li>
                <a
                  href={formatRoute({ area: 'home' })}
                  aria-current={route.area === 'home' ? 'page' : undefined}
                >
                  {t('navigation.home')}
                </a>
              </li>
              <li>
                <a
                  href={formatRoute({ area: 'sandbox', view: 'table' })}
                  aria-current={route.area === 'sandbox' ? 'page' : undefined}
                >
                  {t('navigation.sandboxWorld')}
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      {route.area === 'home' ? (
        <HomePage unknownRoute={unknownRoute} />
      ) : (
        <Suspense fallback={<p className="loading">{t('worldEditor.loading')}</p>}>
          <SandboxPage view={route.view} />
        </Suspense>
      )}
      <footer className="app-footer">
        <p>{t('foundation.privacyNote')}</p>
      </footer>
    </div>
  )
}
