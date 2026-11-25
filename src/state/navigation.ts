// Typed navigation synchronised with location.hash (ADR-024). Only areas that exist are routable.
import { createStore } from 'zustand/vanilla'

export type Route = { readonly area: 'home' } | { readonly area: 'sandbox'; readonly view: 'world' }

export interface NavigationState {
  readonly route: Route
  /** True when the last hash could not be resolved (the start view shows a hint). */
  readonly unknownRoute: boolean
}

export const HOME: Route = { area: 'home' }

export function parseHash(hash: string): NavigationState {
  const path = hash.replace(/^#\/?/, '').replace(/\/+$/, '')
  if (path === '') return { route: HOME, unknownRoute: false }
  if (path === 'sandbox/world' || path === 'sandbox')
    return { route: { area: 'sandbox', view: 'world' }, unknownRoute: false }
  return { route: HOME, unknownRoute: true }
}

export function formatRoute(route: Route): string {
  return route.area === 'home' ? '#/' : `#/${route.area}/${route.view}`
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
