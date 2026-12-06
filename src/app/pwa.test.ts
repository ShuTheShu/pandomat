// Service worker updates (ADR-026, ADR-062): a waiting version is offered and activated only by
// „Neu laden“, and only after every pending change is stored.
import 'fake-indexeddb/auto'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorld } from '../core/world-commands'
import { openRepository } from '../persistence/database'
import { appUpdateStore } from '../state/app-update'
import { initializeAppState, projectLibrary } from '../state/hooks'
import { emptyProgram, projectDocument } from '../state/projects'
import { RESUME_CHECK_GAP_MS, UPDATE_CHECK_INTERVAL_MS, registerServiceWorker, watchForUpdates } from './pwa'

interface Registration {
  readonly onNeedRefresh: () => void
  readonly onOfflineReady: () => void
  readonly onRegisteredSW: (url: string, registration: ServiceWorkerRegistration | undefined) => void
}
const sw = vi.hoisted(() => ({
  options: undefined as Registration | undefined,
  update: vi.fn<(reload?: boolean) => Promise<void>>(() => Promise.resolve()),
}))
vi.mock('virtual:pwa-register', () => ({
  registerSW: (options: Registration) => {
    sw.options = options
    return sw.update
  },
}))

let failWrites = false
let edits = 0

beforeAll(async () => {
  const opened = await openRepository({ name: 'pwa-test' })
  if (opened.mode !== 'writable') throw new Error(opened.mode)
  const { repository } = opened
  const putProject = repository.putProject.bind(repository)
  // The storage boundary: a write fails like a full device would make it fail.
  const failing = {
    ...repository,
    putProject: (p: Parameters<typeof putProject>[0]) =>
      failWrites ? Promise.reject(new DOMException('quota used up', 'QuotaExceededError')) : putProject(p),
  }
  initializeAppState({ mode: 'writable', repository: failing, data: opened.data })
})

beforeEach(() => {
  sw.options = undefined
  sw.update.mockClear()
  appUpdateStore.setState({ available: false, offlineReady: false, activate: undefined })
  vi.stubGlobal('navigator', { serviceWorker: {} })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const editSomething = () => {
  edits += 1
  projectLibrary()
    .getState()
    .upsert(
      projectDocument({
        id: 'sandbox',
        title: `Garten ${String(edits)}`,
        program: emptyProgram(),
        world: createWorld(5, 5),
      }),
    )
}

const offerUpdate = (): (() => Promise<void>) => {
  registerServiceWorker()
  sw.options?.onNeedRefresh()
  const { available, activate } = appUpdateStore.getState()
  expect(available).toBe(true)
  if (activate === undefined) throw new Error('no activate')
  return activate
}

describe('app update (ADR-026)', () => {
  it('offers a waiting version and activates it after the pending changes are stored', async () => {
    failWrites = false
    const activate = offerUpdate()
    expect(sw.update).not.toHaveBeenCalled()
    editSomething()
    await activate()
    expect(sw.update).toHaveBeenCalledWith(true)
  })

  it('does not reload for the update while a change could not be stored (ADR-062)', async () => {
    failWrites = true
    const activate = offerUpdate()
    editSomething()
    await activate()
    expect(sw.update).not.toHaveBeenCalled()
    expect(appUpdateStore.getState().available).toBe(true)
  })

  it('reports when the app works offline', () => {
    registerServiceWorker()
    sw.options?.onOfflineReady()
    expect(appUpdateStore.getState().offlineReady).toBe(true)
  })

  it('registers nothing without service worker support', () => {
    vi.stubGlobal('navigator', {})
    registerServiceWorker()
    expect(sw.options).toBeUndefined()
  })
})

describe('looking for a new version (ADR-137)', () => {
  /** A page that can be hidden and shown again, like an app on the iPhone home screen. */
  const page = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  const show = (state: 'visible' | 'hidden') => {
    page.visibilityState = state
    page.dispatchEvent(new Event('visibilitychange'))
  }
  let clock = 0
  const now = () => clock
  const registration = (update = vi.fn(() => Promise.resolve())) => ({
    installing: null as ServiceWorker | null,
    update,
  })

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('document', page)
    vi.stubGlobal('navigator', { serviceWorker: {}, onLine: true })
    clock = 0
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('looks once an hour while the app stays open', () => {
    const r = registration()
    watchForUpdates(r, now)
    expect(r.update).not.toHaveBeenCalled()
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS)
    expect(r.update).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS)
    expect(r.update).toHaveBeenCalledTimes(2)
  })

  it('looks when the app comes back to the screen, but not again within a minute', () => {
    const r = registration()
    watchForUpdates(r, now)
    clock = RESUME_CHECK_GAP_MS - 1
    show('hidden')
    show('visible')
    expect(r.update).not.toHaveBeenCalled()
    clock = RESUME_CHECK_GAP_MS
    show('hidden')
    expect(r.update).not.toHaveBeenCalled()
    show('visible')
    expect(r.update).toHaveBeenCalledTimes(1)
    clock += RESUME_CHECK_GAP_MS / 2
    show('visible')
    expect(r.update).toHaveBeenCalledTimes(1)
  })

  it('does not look while a version is installing or without network', () => {
    const r = registration()
    watchForUpdates(r, now)
    r.installing = {} as ServiceWorker
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS)
    r.installing = null
    vi.stubGlobal('navigator', { serviceWorker: {}, onLine: false })
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS)
    expect(r.update).not.toHaveBeenCalled()
  })

  it('stays quiet when looking fails and looks again next time', async () => {
    const r = registration(vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
    watchForUpdates(r, now)
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS)
    await Promise.resolve()
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS)
    expect(r.update).toHaveBeenCalledTimes(2)
  })

  it('starts watching once the service worker is registered', () => {
    const r = registration()
    registerServiceWorker()
    sw.options?.onRegisteredSW('sw.js', r as unknown as ServiceWorkerRegistration)
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS)
    expect(r.update).toHaveBeenCalledTimes(1)
    // Without a registration (registration failed) there is nothing to watch.
    expect(() => {
      sw.options?.onRegisteredSW('sw.js', undefined)
    }).not.toThrow()
  })
})
