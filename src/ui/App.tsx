import { lazy, Suspense, useEffect } from 'react'
import { t, type MessageKey } from '../i18n'
import { useNavigation } from '../state/hooks'
import { formatRoute, type Route } from '../state/navigation'
import { HomePage } from './HomePage'

// PixiJS and React Flow are only loaded with the workspaces that need them.
const SandboxPage = lazy(() => import('./sandbox/SandboxPage').then((m) => ({ default: m.SandboxPage })))
const LevelListPage = lazy(() => import('./learn/LevelListPage').then((m) => ({ default: m.LevelListPage })))
const LevelPage = lazy(() => import('./learn/LevelPage').then((m) => ({ default: m.LevelPage })))
const CreateListPage = lazy(() =>
  import('./create/CreateListPage').then((m) => ({ default: m.CreateListPage })),
)
const LevelEditorPage = lazy(() =>
  import('./create/LevelEditorPage').then((m) => ({ default: m.LevelEditorPage })),
)

type Area = 'home' | 'learn' | 'sandbox' | 'create'

const NAV: readonly { area: Area; route: Route; label: MessageKey }[] = [
  { area: 'home', route: { area: 'home' }, label: 'navigation.home' },
  { area: 'learn', route: { area: 'learn' }, label: 'navigation.learn' },
  { area: 'sandbox', route: { area: 'sandbox', view: 'table' }, label: 'navigation.sandboxWorld' },
  { area: 'create', route: { area: 'create' }, label: 'navigation.create' },
]

function areaOf(route: Route): Area {
  if (route.area === 'level') return 'learn'
  if (route.area === 'editLevel') return 'create'
  return route.area
}

const TITLES = {
  home: 'app.title',
  learn: 'navigation.learn',
  sandbox: 'sandbox.heading',
  create: 'navigation.create',
} as const satisfies Record<Area, MessageKey>

function Page({ route, unknownRoute }: { route: Route; unknownRoute: boolean }) {
  switch (route.area) {
    case 'home':
      return <HomePage unknownRoute={unknownRoute} />
    case 'sandbox':
      return <SandboxPage view={route.view} />
    case 'learn':
      return <LevelListPage />
    case 'level':
      return <LevelPage levelId={route.levelId} view={route.view} />
    case 'create':
      return <CreateListPage />
    case 'editLevel':
      return <LevelEditorPage levelId={route.levelId} />
  }
}

export function App() {
  const route = useNavigation((s) => s.route)
  const unknownRoute = useNavigation((s) => s.unknownRoute)
  const area = areaOf(route)
  useEffect(() => {
    document.title = area === 'home' ? t('app.title') : `${t(TITLES[area])} – ${t('app.title')}`
  }, [area])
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
              {NAV.map((item) => (
                <li key={item.area}>
                  <a href={formatRoute(item.route)} aria-current={item.area === area ? 'page' : undefined}>
                    {t(item.label)}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <Suspense fallback={<p className="loading">{t('worldEditor.loading')}</p>}>
        <Page route={route} unknownRoute={unknownRoute} />
      </Suspense>
      <footer className="app-footer">
        <p>{t('foundation.privacyNote')}</p>
      </footer>
    </div>
  )
}
