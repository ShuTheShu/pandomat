// React bindings for the application stores. UI components use these hooks instead of Zustand.
// The stores are created once: by `initializeAppState` with the data loaded from IndexedDB before the
// app renders (bootstrap.ts), or lazily and empty (tests, render lab).
import { useStore, type StoreApi } from 'zustand'
import type { Automaton, Level } from '../core/types'
import type { BedStore } from './bed'
import { createRuleViewsStore, type RuleViewsStore } from './rule-views'
import { readActiveProfileId, readProfiles, reloadApp } from '../platform/profiles'
import { createProfilesStore, type ProfilesStore } from './profiles'
import { appUpdateStore, type AppUpdateState } from './app-update'
import type { LoadedData, Repository } from '../persistence/database'
import type { LevelSession, LevelSessionStore } from './level-session'
import { createLevelLibrary, findLevel, type LevelLibraryStore } from './level-library'
import { createNavigationStore, formatRoute, syncWithHash, type NavigationStore } from './navigation'
import { createMotionStore, type MotionStore } from './motion'
import { createOutfitStore, type OutfitStore } from './outfit'
import { createGardenStyleStore, type GardenStyleStore } from './garden-style'
import { createDemoStore, type DemoStore } from './guide-demo'
import { createOnboardingStore, type OnboardingStore } from './onboarding'
import { resetGuideBarIntroSeen } from './guide-bar'
import { resetPathNoticesSeen } from './path-notice'
import { forgetLessonSeen, levelEntryRoute, resetLessonsSeen } from './lessons'
import { resetProgramHelpSeen } from './program-help'
import { connectPersistence, META_KEYS } from './persistence-sync'
import type { ProgramEditorStore } from './program-editor'
import { createProgressStore, statusOf, type ProgressEntry, type ProgressStore } from './progress'
import { createProjectLibrary, type ProjectLibraryStore } from './projects'
import type { Sandbox } from './sandbox'
import type { SimulationStore } from './simulation'
import {
  createStorageController,
  type StorageController,
  type StorageMode,
  type StorageState,
} from './storage'
import { createTestWorldEditor } from './test-world-editor'
import { createWorkspace, type SandboxWorkspace, type Workspace } from './workspace'
import { currentWorld, type WorldEditorStore } from './world-editor'

export type WorldEditorStoreApi = StoreApi<WorldEditorStore>
export type ProgramEditorStoreApi = StoreApi<ProgramEditorStore>
export type SimulationStoreApi = StoreApi<SimulationStore>
export type LevelLibraryStoreApi = StoreApi<LevelLibraryStore>
export type ProgressStoreApi = StoreApi<ProgressStore>
export type LevelSessionStoreApi = StoreApi<LevelSessionStore>
export type ProjectLibraryStoreApi = StoreApi<ProjectLibraryStore>

interface AppState {
  readonly progress: StoreApi<ProgressStore>
  readonly library: StoreApi<LevelLibraryStore>
  readonly projects: StoreApi<ProjectLibraryStore>
  readonly workspace: Workspace
  readonly storage: StorageController
  readonly repository: Repository | undefined
}

export interface AppStateOptions {
  readonly mode: StorageMode
  readonly data?: LoadedData
  readonly repository?: Repository
  readonly databaseVersion?: number
  readonly persisted?: boolean
  readonly requestPersistence?: () => Promise<boolean | undefined>
}

let app: AppState | undefined
let navigation: StoreApi<NavigationStore> | undefined
let onboardingInstance: StoreApi<OnboardingStore> | undefined
let motionInstance: StoreApi<MotionStore> | undefined
let ruleViewsInstance: StoreApi<RuleViewsStore> | undefined
let profilesInstance: StoreApi<ProfilesStore> | undefined
const testWorldEditors = new Map<string, WorldEditorStoreApi>()

const metaString = (data: LoadedData | undefined, key: string): string | undefined => {
  const value = data?.meta[key]
  return typeof value === 'string' ? value : undefined
}

/** Creates all stores from loaded data and connects them to the repository (autosave). */
export function initializeAppState(options: AppStateOptions): void {
  if (app !== undefined) throw new Error('initializeAppState: app state already exists')
  app = createAppState(options)
}

function createAppState(options: AppStateOptions): AppState {
  const { data, repository } = options
  const progress = createProgressStore(undefined, (data?.progress ?? []).filter(isEntry))
  const library = createLevelLibrary({
    progress,
    custom: data?.levels ?? [],
    references: Object.fromEntries(
      (data?.references ?? []).map((r): [string, Automaton] => [r.levelId, r.automaton]),
    ),
  })
  const activeSandboxId = metaString(data, META_KEYS.activeSandboxId)
  const projects = createProjectLibrary({
    projects: data?.projects ?? [],
    ...(activeSandboxId === undefined ? {} : { activeSandboxId }),
  })
  const storage = createStorageController({
    mode: options.mode,
    initial: {
      lastBackupAt: metaString(data, META_KEYS.lastBackupAt),
      quarantine: data?.quarantine ?? [],
      databaseVersion: options.databaseVersion,
      persisted: options.persisted,
      dataNoticeDismissed: data?.meta[META_KEYS.dataNoticeDismissed] === true,
    },
    ...(options.requestPersistence === undefined ||
    metaString(data, META_KEYS.persistenceRequestedAt) !== undefined
      ? {}
      : {
          requestPersistence: options.requestPersistence,
          onPersistenceRequested: () => {
            void repository?.setMeta(META_KEYS.persistenceRequestedAt, new Date().toISOString())
          },
        }),
  })
  const workspace = createWorkspace({ library, progress, projects })
  if (repository !== undefined && options.mode === 'writable')
    connectPersistence({ progress, library, projects }, repository, storage)
  return { progress, library, projects, workspace, storage, repository }
}

function isEntry(record: { readonly status: string }): record is ProgressEntry {
  return record.status !== 'notStarted'
}

function appState(): AppState {
  app ??= createAppState({ mode: 'memory' })
  return app
}

/** App-wide navigation store, created and connected to the URL on first use. */
export function navigationStore(): StoreApi<NavigationStore> {
  if (navigation === undefined) {
    navigation = createNavigationStore()
    syncWithHash(navigation)
  }
  return navigation
}

export const progress = (): StoreApi<ProgressStore> => appState().progress
export const levelLibrary = (): StoreApi<LevelLibraryStore> => appState().library
export const projectLibrary = (): StoreApi<ProjectLibraryStore> => appState().projects
export const workspace = (): Workspace => appState().workspace
export const storageController = (): StorageController => appState().storage
export const repository = (): Repository | undefined => appState().repository

export function onboarding(): StoreApi<OnboardingStore> {
  onboardingInstance ??= createOnboardingStore()
  return onboardingInstance
}

let demoInstance: StoreApi<DemoStore> | undefined
/** "Vorführung" of a level's guide (ADR-045): one at a time, in a session of its own. */
export function demo(): StoreApi<DemoStore> {
  demoInstance ??= createDemoStore(levelLibrary())
  return demoInstance
}

export function useDemo<T>(selector: (s: DemoStore) => T): T {
  return useStore(demo(), selector)
}

/** The sandbox of the active sandbox project (non-reactive; use `useSandbox` in components). */
export function sandbox(): Sandbox {
  return workspace().sandbox.getState().sandbox
}

/** One working session per level (program, debugger, results); kept while the app runs. */
export function levelSession(levelId: string): LevelSession {
  return workspace().levelSession(levelId)
}

/** Forgets the session and world editors of a deleted level. */
export function dropLevelSession(levelId: string): void {
  workspace().dropLevelSession(levelId)
  for (const key of [...testWorldEditors.keys()])
    if (key.startsWith(`${levelId}/`)) testWorldEditors.delete(key)
}

/**
 * World editor for one test world of a custom level (kept per test world for undo). The editor is
 * created again when the level holds a world it did not write itself – after "Frühere Version
 * wiederherstellen", an import that replaced the level, a mode switch, or a deleted and re-added
 * test world with the same id – so it never shows, and writes back, an outdated world.
 */
export function testWorldEditor(levelId: string, testCaseId: string): WorldEditorStoreApi {
  const key = `${levelId}/${testCaseId}`
  const stored = findLevel(levelLibrary().getState(), levelId)?.level.testCases.find(
    (tc) => tc.id === testCaseId,
  )?.world
  let store = testWorldEditors.get(key)
  if (store !== undefined && stored !== undefined && currentWorld(store.getState()) !== stored) {
    store = undefined
  }
  if (store === undefined) {
    store = createTestWorldEditor(levelLibrary(), levelId, testCaseId)
    testWorldEditors.set(key, store)
  }
  return store
}

export function useNavigation<T>(selector: (s: NavigationStore) => T): T {
  return useStore(navigationStore(), selector)
}

export function useSandbox<T>(selector: (s: SandboxWorkspace) => T): T {
  return useStore(workspace().sandbox, selector)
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

export function useLevelLibrary<T>(selector: (s: LevelLibraryStore) => T): T {
  return useStore(levelLibrary(), selector)
}

export function useProgress<T>(selector: (s: ProgressStore) => T): T {
  return useStore(progress(), selector)
}

/** Link to a level of the path: a new level shows its introduction first (ADR-046). */
export function useLevelEntryHref(): (level: Level) => string {
  const state = useProgress((s) => s)
  return (level) => formatRoute(levelEntryRoute(level.id, statusOf(state, level.id, level.revision)))
}

export function useProjects<T>(selector: (s: ProjectLibraryStore) => T): T {
  return useStore(projectLibrary(), selector)
}

export function useStorage<T>(selector: (s: StorageState) => T): T {
  return useStore(storageController().store, selector)
}

export function motion(): StoreApi<MotionStore> {
  motionInstance ??= createMotionStore()
  return motionInstance
}

export function useMotion<T>(selector: (s: MotionStore) => T): T {
  return useStore(motion(), selector)
}

let gardenStyleInstance: StoreApi<GardenStyleStore> | undefined

/** „Garten“ (PD-068): how varied the garden looks on this device. */
export function gardenStyle(): StoreApi<GardenStyleStore> {
  gardenStyleInstance ??= createGardenStyleStore()
  return gardenStyleInstance
}

export function useGardenStyle<T>(selector: (s: GardenStyleStore) => T): T {
  return useStore(gardenStyle(), selector)
}

let outfitInstance: StoreApi<OutfitStore> | undefined

/** „Dein Panda“ (PD-042): the outfit of the active profile. */
export function outfit(): StoreApi<OutfitStore> {
  outfitInstance ??= createOutfitStore()
  return outfitInstance
}

export function useOutfit<T>(selector: (s: OutfitStore) => T): T {
  return useStore(outfit(), selector)
}

export function useAppUpdate<T>(selector: (s: AppUpdateState) => T): T {
  return useStore(appUpdateStore, selector)
}

/** Local profiles of this device (PD-014); switching reloads the app with the other database. */
export function profiles(): StoreApi<ProfilesStore> {
  if (profilesInstance === undefined) {
    const list = readProfiles()
    profilesInstance = createProfilesStore({
      profiles: list,
      activeId: readActiveProfileId(list),
      flush: () => storageController().flush(),
      reload: reloadApp,
    })
  }
  return profilesInstance
}

export function useProfiles<T>(selector: (s: ProfilesStore) => T): T {
  return useStore(profiles(), selector)
}

/**
 * "Lernpfad zurücksetzen" (PD-014, PD-065): forgets the progress and the programs of all levels of
 * the active profile and everything the path showed only once (tour, program helps, introductions,
 * the guide bar's explanation). The profile's settings (outfit, „Mehr Hilfe anzeigen“), sandbox
 * projects, own levels and their reference solutions stay.
 */
export async function resetLearningPath(): Promise<void> {
  const library = projectLibrary().getState()
  for (const project of Object.values(library.projects)) {
    if (project.level !== undefined) projectLibrary().getState().remove(project.id)
  }
  progress().getState().reset()
  workspace().dropAllLevelSessions()
  onboarding().getState().reset()
  resetProgramHelpSeen()
  resetLessonsSeen()
  resetGuideBarIntroSeen()
  resetPathNoticesSeen()
  // Written at once, so a reload right afterwards cannot bring the old progress back.
  await storageController().flush()
}

/** "Nochmal allein versuchen" (ADR-048): empty program, the level stays completed; saved at once. */
export async function retryLevelAlone(levelId: string): Promise<void> {
  workspace().retryLevel(levelId)
  await storageController().flush()
}

/** „Mit dem Beispielprogramm neu beginnen“ (ADR-097), saved at once like „Level neu beginnen“. */
export async function restartWithExample(levelId: string): Promise<void> {
  workspace().restartWithExample(levelId)
  await storageController().flush()
}

/** Starts the demo of a level and counts it as strong help of the learner's session (ADR-048). */
export function watchDemo(levelId: string): void {
  levelSession(levelId).session.getState().noteDemo()
  demo().getState().start(levelId)
}

/** "Level neu beginnen" (ADR-043), saved at once like "Lernpfad zurücksetzen"; the introduction comes first again (ADR-046). */
export async function resetLevel(levelId: string): Promise<void> {
  workspace().resetLevel(levelId)
  forgetLessonSeen(levelId)
  await storageController().flush()
}

/** The views of acceptor rules of the active profile (PD-076). */
export function ruleViews(): StoreApi<RuleViewsStore> {
  ruleViewsInstance ??= createRuleViewsStore()
  return ruleViewsInstance
}

export function useRuleViews<T>(selector: (s: RuleViewsStore) => T): T {
  return useStore(ruleViews(), selector)
}

export function useOnboarding<T>(selector: (s: OnboardingStore) => T): T {
  return useStore(onboarding(), selector)
}

export type BedStoreApi = StoreApi<BedStore>

export function useBed<T>(store: BedStoreApi, selector: (s: BedStore) => T): T {
  return useStore(store, selector)
}

export function useLevelSession<T>(store: LevelSessionStoreApi, selector: (s: LevelSessionStore) => T): T {
  return useStore(store, selector)
}
