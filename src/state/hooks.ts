// React bindings for the application stores. UI components use these hooks instead of Zustand.
import { useStore, type StoreApi } from 'zustand'
import { createNavigationStore, syncWithHash, type NavigationStore } from './navigation'
import type { ProgramEditorStore } from './program-editor'
import { createLevelLibrary, type LevelLibraryStore } from './level-library'
import { createLevelSession, type LevelSession, type LevelSessionStore } from './level-session'
import { createOnboardingStore, type OnboardingStore } from './onboarding'
import { createProgressStore, type ProgressStore } from './progress'
import { createSandbox, type Sandbox } from './sandbox'
import { createTestWorldEditor } from './test-world-editor'
import type { SimulationStore } from './simulation'
import type { WorldEditorStore } from './world-editor'

export type WorldEditorStoreApi = StoreApi<WorldEditorStore>

export type ProgramEditorStoreApi = StoreApi<ProgramEditorStore>
export type SimulationStoreApi = StoreApi<SimulationStore>

export type LevelLibraryStoreApi = StoreApi<LevelLibraryStore>
export type ProgressStoreApi = StoreApi<ProgressStore>
export type LevelSessionStoreApi = StoreApi<LevelSessionStore>

let navigation: StoreApi<NavigationStore> | undefined
let sandboxInstance: Sandbox | undefined
let progressInstance: StoreApi<ProgressStore> | undefined
let libraryInstance: StoreApi<LevelLibraryStore> | undefined
let onboardingInstance: StoreApi<OnboardingStore> | undefined
const sessions = new Map<string, LevelSession>()
const testWorldEditors = new Map<string, WorldEditorStoreApi>()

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

/** Local learning progress (in memory until persistence in M6). */
export function progress(): StoreApi<ProgressStore> {
  progressInstance ??= createProgressStore()
  return progressInstance
}

export function levelLibrary(): StoreApi<LevelLibraryStore> {
  libraryInstance ??= createLevelLibrary({ progress: progress() })
  return libraryInstance
}

export function onboarding(): StoreApi<OnboardingStore> {
  onboardingInstance ??= createOnboardingStore()
  return onboardingInstance
}

/** One working session per level (program, debugger, results); kept while the app runs. */
export function levelSession(levelId: string): LevelSession {
  let session = sessions.get(levelId)
  if (session === undefined) {
    session = createLevelSession(levelId, levelLibrary(), progress())
    sessions.set(levelId, session)
  }
  return session
}

/** Forgets the session and world editors of a deleted level. */
export function dropLevelSession(levelId: string): void {
  sessions.delete(levelId)
  for (const key of [...testWorldEditors.keys()])
    if (key.startsWith(`${levelId}/`)) testWorldEditors.delete(key)
}

/** World editor for one test world of a custom level (kept per test world for undo). */
export function testWorldEditor(levelId: string, testCaseId: string): WorldEditorStoreApi {
  const key = `${levelId}/${testCaseId}`
  let store = testWorldEditors.get(key)
  if (store === undefined) {
    store = createTestWorldEditor(levelLibrary(), levelId, testCaseId)
    testWorldEditors.set(key, store)
  }
  return store
}

export function useLevelLibrary<T>(selector: (s: LevelLibraryStore) => T): T {
  return useStore(levelLibrary(), selector)
}

export function useProgress<T>(selector: (s: ProgressStore) => T): T {
  return useStore(progress(), selector)
}

export function useOnboarding<T>(selector: (s: OnboardingStore) => T): T {
  return useStore(onboarding(), selector)
}

export function useLevelSession<T>(store: LevelSessionStoreApi, selector: (s: LevelSessionStore) => T): T {
  return useStore(store, selector)
}
