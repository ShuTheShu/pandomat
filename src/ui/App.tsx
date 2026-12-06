import { lazy, Suspense, useEffect } from 'react'
import { t, type MessageKey } from '../i18n'
import { useMotion, useNavigation } from '../state/hooks'
import { formatRoute, pageKey, type Route } from '../state/navigation'
import { AppVersion } from './AppVersion'
import { ErrorBoundary } from './ErrorBoundary'
import { HomePage } from './HomePage'
import { MainNav, type NavItem } from './MainNav'
import { SaveIndicator, StorageNotices, UpdateNotice } from './StorageStatus'
import { ProfileChip } from './settings/ProfileChip'
import { Wordmark } from './Wordmark'

// PixiJS and React Flow are only loaded with the workspaces that need them.
const SandboxPage = lazy(() => import('./sandbox/SandboxPage').then((m) => ({ default: m.SandboxPage })))
const LevelListPage = lazy(() => import('./learn/LevelListPage').then((m) => ({ default: m.LevelListPage })))
const LevelPage = lazy(() => import('./learn/LevelPage').then((m) => ({ default: m.LevelPage })))
const LessonPage = lazy(() => import('./learn/LessonPage').then((m) => ({ default: m.LessonPage })))
const BookPage = lazy(() => import('./learn/BookPage').then((m) => ({ default: m.BookPage })))
const CreateListPage = lazy(() =>
  import('./create/CreateListPage').then((m) => ({ default: m.CreateListPage })),
)
const LevelEditorPage = lazy(() =>
  import('./create/LevelEditorPage').then((m) => ({ default: m.LevelEditorPage })),
)
const ProjectsPage = lazy(() => import('./projects/ProjectsPage').then((m) => ({ default: m.ProjectsPage })))
const SettingsPage = lazy(() => import('./settings/SettingsPage').then((m) => ({ default: m.SettingsPage })))

type Area = 'home' | 'learn' | 'book' | 'sandbox' | 'create' | 'projects' | 'settings'

const NAV: readonly NavItem<Area>[] = [
  { area: 'home', route: { area: 'home' }, label: 'navigation.home' },
  { area: 'learn', route: { area: 'learn' }, label: 'navigation.learn' },
  { area: 'book', route: { area: 'book' }, label: 'navigation.book' },
  { area: 'sandbox', route: { area: 'sandbox', view: 'table' }, label: 'navigation.sandboxWorld' },
  { area: 'create', route: { area: 'create' }, label: 'navigation.create' },
  { area: 'projects', route: { area: 'projects' }, label: 'navigation.projects' },
  { area: 'settings', route: { area: 'settings' }, label: 'navigation.settings' },
]

function areaOf(route: Route): Area {
  if (route.area === 'level' || route.area === 'lesson') return 'learn'
  if (route.area === 'editLevel') return 'create'
  return route.area
}

const TITLES = {
  home: 'app.title',
  learn: 'navigation.learn',
  book: 'navigation.book',
  sandbox: 'sandbox.heading',
  create: 'navigation.create',
  projects: 'navigation.projects',
  settings: 'navigation.settings',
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
    case 'lesson':
      return <LessonPage levelId={route.levelId} />
    case 'book':
      return <BookPage />
    case 'create':
      return <CreateListPage />
    case 'editLevel':
      return <LevelEditorPage levelId={route.levelId} />
    case 'projects':
      return <ProjectsPage />
    case 'settings':
      return <SettingsPage />
  }
}

export function App() {
  const route = useNavigation((s) => s.route)
  const unknownRoute = useNavigation((s) => s.unknownRoute)
  const area = areaOf(route)
  const reduceMotion = useMotion((s) => s.reduceMotion)
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion)
  }, [reduceMotion])
  useEffect(() => {
    document.title = area === 'home' ? t('app.title') : `${t(TITLES[area])} – ${t('app.title')}`
  }, [area])
  // A new page starts at the top (tester feedback, ADR-102): links on the path map, „Weiter mit …“
  // or the way from an introduction into its level otherwise kept the scroll position of the
  // previous, often longer page. Views of the same page keep it (see `pageKey`).
  const page = pageKey(route)
  useEffect(() => {
    document.documentElement.scrollTop = 0
  }, [page])
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-brand">
            <div className="app-brand-row">
              <p className="app-title wordmark">
                <Wordmark />
              </p>
              <SaveIndicator />
            </div>
            <p className="app-tagline">{t('app.tagline')}</p>
            <ProfileChip />
          </div>
          <MainNav items={NAV} current={area} pageKey={page} />
        </div>
      </header>
      <UpdateNotice />
      <StorageNotices
        showBackupNotice={area === 'settings' || area === 'projects'}
        linkToSettings={area !== 'settings'}
      />
      <ErrorBoundary resetKey={formatRoute(route)}>
        <Suspense fallback={<p className="loading">{t('worldEditor.loading')}</p>}>
          <Page route={route} unknownRoute={unknownRoute} />
        </Suspense>
      </ErrorBoundary>
      <footer className="app-footer">
        <p>{t('foundation.privacyNote')}</p>
        {/* Small on the start page (PD-074), and in „Einstellungen“ → „Hilfe“. */}
        {area === 'home' && <AppVersion className="app-version" />}
      </footer>
    </div>
  )
}
