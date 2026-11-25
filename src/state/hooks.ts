// React bindings for the application stores. UI components use these hooks instead of Zustand.
import { useStore, type StoreApi } from 'zustand'
import { createNavigationStore, syncWithHash, type NavigationStore } from './navigation'
import { createWorldEditorStore, type WorldEditorStore } from './world-editor'

export type WorldEditorStoreApi = StoreApi<WorldEditorStore>

let navigation: StoreApi<NavigationStore> | undefined
let sandboxWorld: WorldEditorStoreApi | undefined

/** App-wide navigation store, created and connected to the URL on first use. */
export function navigationStore(): StoreApi<NavigationStore> {
  if (navigation === undefined) {
    navigation = createNavigationStore()
    syncWithHash(navigation)
  }
  return navigation
}

/** World editor of the sandbox (persistence follows in M6). */
export function sandboxWorldEditor(): WorldEditorStoreApi {
  sandboxWorld ??= createWorldEditorStore()
  return sandboxWorld
}

export function useNavigation<T>(selector: (s: NavigationStore) => T): T {
  return useStore(navigationStore(), selector)
}

export function useWorldEditor<T>(store: WorldEditorStoreApi, selector: (s: WorldEditorStore) => T): T {
  return useStore(store, selector)
}
