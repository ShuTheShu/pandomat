// React bindings for the application stores. UI components use these hooks instead of Zustand.
import { useStore, type StoreApi } from 'zustand'
import { createNavigationStore, syncWithHash, type NavigationStore } from './navigation'
import type { ProgramEditorStore } from './program-editor'
import { createSandbox, type Sandbox } from './sandbox'
import type { SimulationStore } from './simulation'
import type { WorldEditorStore } from './world-editor'

export type WorldEditorStoreApi = StoreApi<WorldEditorStore>

export type ProgramEditorStoreApi = StoreApi<ProgramEditorStore>
export type SimulationStoreApi = StoreApi<SimulationStore>

let navigation: StoreApi<NavigationStore> | undefined
let sandboxInstance: Sandbox | undefined

/** App-wide navigation store, created and connected to the URL on first use. */
export function navigationStore(): StoreApi<NavigationStore> {
  if (navigation === undefined) {
    navigation = createNavigationStore()
    syncWithHash(navigation)
  }
  return navigation
}

/** The sandbox workspace (persistence follows in M6). */
export function sandbox(): Sandbox {
  sandboxInstance ??= createSandbox()
  return sandboxInstance
}

export function useNavigation<T>(selector: (s: NavigationStore) => T): T {
  return useStore(navigationStore(), selector)
}

export function useWorldEditor<T>(store: WorldEditorStoreApi, selector: (s: WorldEditorStore) => T): T {
  return useStore(store, selector)
}

export function useProgramEditor<T>(store: ProgramEditorStoreApi, selector: (s: ProgramEditorStore) => T): T {
  return useStore(store, selector)
}

export function useSimulation<T>(store: SimulationStoreApi, selector: (s: SimulationStore) => T): T {
  return useStore(store, selector)
}
