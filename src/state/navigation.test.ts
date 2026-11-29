// Typed routes in the URL hash (ADR-024): every area round-trips, and back/forward update the store.
import { afterEach, describe, expect, it } from 'vitest'
import { createNavigationStore, formatRoute, parseHash, syncWithHash, type Route } from './navigation'

afterEach(() => {
  window.location.hash = ''
})

describe('routes', () => {
  it.each<[string, Route]>([
    ['#/projects', { area: 'projects' }],
    ['#/settings', { area: 'settings' }],
    ['#/book', { area: 'book' }],
    ['#/create', { area: 'create' }],
    ['#/learn', { area: 'learn' }],
    ['#/create/custom-1', { area: 'editLevel', levelId: 'custom-1' }],
    ['#/learn/L01-x/intro', { area: 'lesson', levelId: 'L01-x' }],
  ])('%s round-trips', (hash, route) => {
    expect(parseHash(hash)).toEqual({ route, unknownRoute: false })
    expect(formatRoute(route)).toBe(hash)
  })

  it('accepts a trailing slash and a missing slash after the hash', () => {
    expect(parseHash('#projects/').route).toEqual({ area: 'projects' })
    expect(parseHash('#/learn/L01-x/').route).toEqual({ area: 'level', levelId: 'L01-x', view: 'task' })
  })

  it('treats unknown views, extra parts and invalid ids as unknown routes', () => {
    for (const hash of [
      '#/learn/L01-x/editor',
      '#/learn/L01-x/task/more',
      '#/create/a/b',
      '#/learn/bad id',
      '#/nowhere',
    ])
      expect(parseHash(hash)).toEqual({ route: { area: 'home' }, unknownRoute: true })
  })
})

describe('syncWithHash', () => {
  it('follows back and forward until it is disconnected', () => {
    window.location.hash = '#/projects'
    const store = createNavigationStore()
    const disconnect = syncWithHash(store)
    window.location.hash = '#/book'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(store.getState().route).toEqual({ area: 'book' })
    disconnect()
    window.location.hash = '#/settings'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(store.getState().route).toEqual({ area: 'book' })
  })

  it('a navigation clears the hint of an unknown route and writes the hash only when it changes', () => {
    let hash = '#/nowhere'
    let writes = 0
    const location = {
      get hash() {
        return hash
      },
      set hash(value: string) {
        writes++
        hash = value
      },
    }
    const store = createNavigationStore(location)
    expect(store.getState().unknownRoute).toBe(true)
    store.getState().navigate({ area: 'settings' })
    store.getState().navigate({ area: 'settings' })
    expect(hash).toBe('#/settings')
    expect(writes).toBe(1)
    expect(store.getState()).toMatchObject({ route: { area: 'settings' }, unknownRoute: false })
  })
})
