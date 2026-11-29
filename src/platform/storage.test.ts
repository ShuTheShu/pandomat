// Browser storage facilities (ADR-026): the persistent storage request never breaks the start, and
// the autosave flush follows the app being hidden or closed.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isStoragePersisted, onAppHidden, requestPersistentStorage } from './storage'

/** jsdom has no StorageManager: the test defines one on the navigator and removes it again. */
function stubStorageManager(manager: Partial<Pick<StorageManager, 'persist' | 'persisted'>>): void {
  Object.defineProperty(navigator, 'storage', { value: manager, configurable: true })
}

function setVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'storage')
  Reflect.deleteProperty(document, 'visibilityState')
})

describe('persistent storage (ADR-026)', () => {
  it('passes on the answer of the browser to the request and to the query', async () => {
    const persist = vi.fn(() => Promise.resolve(true))
    const persisted = vi.fn(() => Promise.resolve(false))
    stubStorageManager({ persist, persisted })
    expect(await requestPersistentStorage()).toBe(true)
    expect(await isStoragePersisted()).toBe(false)
    expect(persist).toHaveBeenCalledTimes(1)
    expect(persisted).toHaveBeenCalledTimes(1)
  })

  it('reports "unknown" when the browser has no StorageManager', async () => {
    expect('storage' in navigator).toBe(false)
    expect(await requestPersistentStorage()).toBeUndefined()
    expect(await isStoragePersisted()).toBeUndefined()
  })

  it('reports "unknown" when the browser refuses the request', async () => {
    stubStorageManager({
      persist: () => Promise.reject(new Error('denied')),
      persisted: () => Promise.reject(new Error('denied')),
    })
    expect(await requestPersistentStorage()).toBeUndefined()
    expect(await isStoragePersisted()).toBeUndefined()
  })
})

describe('onAppHidden (autosave flush)', () => {
  it('calls back when the page is hidden or closed, not when it becomes visible', () => {
    const callback = vi.fn()
    const off = onAppHidden(callback)
    setVisibility('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(callback).not.toHaveBeenCalled()
    setVisibility('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(callback).toHaveBeenCalledTimes(1)
    window.dispatchEvent(new Event('pagehide'))
    expect(callback).toHaveBeenCalledTimes(2)
    off()
  })

  it('stops calling back once unsubscribed', () => {
    const callback = vi.fn()
    const off = onAppHidden(callback)
    off()
    setVisibility('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('pagehide'))
    expect(callback).not.toHaveBeenCalled()
  })
})
