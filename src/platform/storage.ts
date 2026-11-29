// Browser storage facilities (ADR-026): persistent storage request and app lifecycle events.
// Android (Capacitor App plugin `pause`) follows with the Android build in M8 (postponed).

/** Asks the browser not to evict our data; undefined when the API is missing. */
export async function requestPersistentStorage(): Promise<boolean | undefined> {
  try {
    return await navigator.storage.persist()
  } catch {
    return undefined
  }
}

/** Whether the browser already granted persistent storage; undefined when unknown. */
export async function isStoragePersisted(): Promise<boolean | undefined> {
  try {
    return await navigator.storage.persisted()
  } catch {
    return undefined
  }
}

/** Calls `callback` whenever the app is hidden or about to be closed (autosave flush). */
export function onAppHidden(callback: () => void): () => void {
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') callback()
  }
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', callback)
  return () => {
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', callback)
  }
}
