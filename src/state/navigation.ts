// Typed navigation synchronised with location.hash (ADR-024). Only areas that exist are routable.
import { createStore } from 'zustand/vanilla'
import { ID_PATTERN } from '../core/limits'

/** Sandbox views; on narrow screens each is a page of its own, the table comes first (ADR-010). */
export const SANDBOX_VIEWS = ['world', 'table', 'graph', 'debugger'] as const
export type SandboxView = (typeof SANDBOX_VIEWS)[number]

/** Views of a level in learn mode; on narrow screens one per page. The task view shows the world too. */
export const LEVEL_VIEWS = ['task', 'table', 'graph', 'debugger'] as const
export type LevelView = (typeof LEVEL_VIEWS)[number]

export type Route =
  | { readonly area: 'home' }
  | { readonly area: 'sandbox'; readonly view: SandboxView }
  | { readonly area: 'learn' }
  | { readonly area: 'level'; readonly levelId: string; readonly view: LevelView }
  /** "Einführung" before a level (PD-016, ADR-046). */
  | { readonly area: 'lesson'; readonly levelId: string }
  /** "Lernbuch": every introduction (ADR-048). */
  | { readonly area: 'book' }
  | { readonly area: 'create' }
  | { readonly area: 'editLevel'; readonly levelId: string }
  | { readonly area: 'projects' }
  | { readonly area: 'settings' }

const ID = ID_PATTERN

export interface NavigationState {
  readonly route: Route
  /** True when the last hash could not be resolved (the start view shows a hint). */
  readonly unknownRoute: boolean
}

export const HOME: Route = { area: 'home' }

export function parseHash(hash: string): NavigationState {
  const path = hash.replace(/^#\/?/, '').replace(/\/+$/, '')
  if (path === '') return { route: HOME, unknownRoute: false }
  if (path === 'projects') return { route: { area: 'projects' }, unknownRoute: false }
  if (path === 'settings') return { route: { area: 'settings' }, unknownRoute: false }
  if (path === 'book') return { route: { area: 'book' }, unknownRoute: false }
  if (path === 'sandbox') return { route: { area: 'sandbox', view: 'table' }, unknownRoute: false }
  const view = SANDBOX_VIEWS.find((v) => path === `sandbox/${v}`)
  if (view !== undefined) return { route: { area: 'sandbox', view }, unknownRoute: false }
  const [first, id, sub, ...rest] = path.split('/')
  if (first === 'learn' && id === undefined) return { route: { area: 'learn' }, unknownRoute: false }
  if (first === 'create' && id === undefined) return { route: { area: 'create' }, unknownRoute: false }
  if (id !== undefined && ID.test(id) && rest.length === 0) {
    if (first === 'learn' && sub === 'intro') {
      return { route: { area: 'lesson', levelId: id }, unknownRoute: false }
    }
    if (first === 'learn') {
      const levelView = sub === undefined ? 'task' : LEVEL_VIEWS.find((v) => v === sub)
      if (levelView !== undefined)
        return { route: { area: 'level', levelId: id, view: levelView }, unknownRoute: false }
    }
    if (first === 'create' && sub === undefined) {
      return { route: { area: 'editLevel', levelId: id }, unknownRoute: false }
    }
  }
  return { route: HOME, unknownRoute: true }
}

export function formatRoute(route: Route): string {
  switch (route.area) {
    case 'home':
      return '#/'
    case 'sandbox':
      return `#/sandbox/${route.view}`
    case 'learn':
      return '#/learn'
    case 'level':
      return `#/learn/${route.levelId}/${route.view}`
    case 'lesson':
      return `#/learn/${route.levelId}/intro`
    case 'book':
      return '#/book'
    case 'create':
      return '#/create'
    case 'editLevel':
      return `#/create/${route.levelId}`
    case 'projects':
      return '#/projects'
    case 'settings':
      return '#/settings'
  }
}

/**
 * The page a route shows, without its view (ADR-102): a new page starts at the top. Views of the
 * same level or of the sandbox are one page on wide screens (table and graph side by side), so
 * switching between them keeps the scroll position; narrow layouts handle views on their own
 * (`useScrollTopOnViewChange`).
 */
export function pageKey(route: Route): string {
  switch (route.area) {
    case 'level':
    case 'lesson':
    case 'editLevel':
      return `${route.area}/${route.levelId}`
    default:
      return route.area
  }
}

export interface NavigationStore extends NavigationState {
  navigate(route: Route): void
}

export function createNavigationStore(location: Pick<Location, 'hash'> = window.location) {
  return createStore<NavigationStore>()((set) => ({
    ...parseHash(location.hash),
    navigate: (route) => {
      const hash = formatRoute(route)
      if (location.hash !== hash) location.hash = hash
      set({ route, unknownRoute: false })
    },
  }))
}

/** Keeps the store in sync with browser back/forward; returns an unsubscribe function. */
export function syncWithHash(
  store: ReturnType<typeof createNavigationStore>,
  target: Window = window,
): () => void {
  const onHashChange = () => {
    store.setState(parseHash(target.location.hash))
  }
  target.addEventListener('hashchange', onHashChange)
  return () => {
    target.removeEventListener('hashchange', onHashChange)
  }
}
