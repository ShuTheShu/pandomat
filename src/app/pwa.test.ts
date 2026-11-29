// Service worker updates (ADR-026, ADR-062): a waiting version is offered and activated only by
// „Neu laden“, and only after every pending change is stored.
import 'fake-indexeddb/auto'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorld } from '../core/world-commands'
import { openRepository } from '../persistence/database'
import { appUpdateStore } from '../state/app-update'
import { initializeAppState, projectLibrary } from '../state/hooks'
import { emptyProgram, projectDocument } from '../state/projects'
import { registerServiceWorker } from './pwa'

interface Registration {
  readonly onNeedRefresh: () => void
  readonly onOfflineReady: () => void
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
