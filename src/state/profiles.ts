// Local profiles (PD-014, ADR-042): create, rename, delete and switch. Switching saves everything
// pending and loads the app again with the other profile's database, so no data of two learners
// ever share one set of stores.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { clearPreferenceScope } from '../platform/preferences'
import {
  DEFAULT_PROFILE_ID,
  deleteProfileDatabase,
  preferenceScopeOf,
  PROFILE_NAME_MAX,
  PROFILES_MAX,
  writeActiveProfileId,
  writeProfiles,
  type DeleteOutcome,
  type ProfileInfo,
} from '../platform/profiles'
import { randomId } from '../platform/ids'

export { PROFILE_NAME_MAX, type ProfileInfo } from '../platform/profiles'

/** `unsaved`: a switch was refused because the latest changes could not be stored. */
export type ProfileProblem = 'limit' | 'name' | 'active' | 'unsaved' | DeleteOutcome

export interface ProfilesState {
  readonly profiles: readonly ProfileInfo[]
  readonly activeId: string
  /** Why the last action was refused; cleared by the next successful one. */
  readonly problem: ProfileProblem | undefined
}

export interface ProfilesActions {
  /** Creates a profile and returns its id; undefined when the name or the limit refuses it. */
  create(name: string): string | undefined
  rename(id: string, name: string): void
  /** Deletes a profile that is not active, with its database and preferences. */
  remove(id: string): Promise<void>
  /** Saves pending work, makes `id` active and loads the app again. */
  switchTo(id: string): Promise<void>
}

export type ProfilesStore = ProfilesState & ProfilesActions

export interface ProfilesDeps {
  readonly profiles: readonly ProfileInfo[]
  readonly activeId: string
  /** Writes everything queued (storage controller) before the app reloads. */
  readonly flush: () => Promise<boolean>
  readonly reload: () => void
  readonly newId?: () => string
  readonly now?: () => string
  readonly deleteDatabase?: (id: string) => Promise<DeleteOutcome>
}

/** A usable name: trimmed, 1-30 characters, not used by another profile (ignoring case). */
export function normalizedName(
  name: string,
  profiles: readonly ProfileInfo[],
  except?: string,
): string | undefined {
  const trimmed = name.trim().replace(/\s+/g, ' ')
  if (trimmed.length === 0 || trimmed.length > PROFILE_NAME_MAX) return undefined
  const key = trimmed.toLocaleLowerCase('de-DE')
  if (profiles.some((p) => p.id !== except && p.name.toLocaleLowerCase('de-DE') === key)) return undefined
  return trimmed
}

export function createProfilesStore(deps: ProfilesDeps): StoreApi<ProfilesStore> {
  const newId = deps.newId ?? (() => randomId())
  const now = deps.now ?? (() => new Date().toISOString())
  const remove = deps.deleteDatabase ?? deleteProfileDatabase
  return createStore<ProfilesStore>()((set, get) => {
    const save = (profiles: readonly ProfileInfo[]) => {
      writeProfiles(profiles)
      set({ profiles, problem: undefined })
    }
    return {
      profiles: deps.profiles,
      activeId: deps.activeId,
      problem: undefined,
      create: (name) => {
        const { profiles } = get()
        if (profiles.length >= PROFILES_MAX) {
          set({ problem: 'limit' })
          return undefined
        }
        const valid = normalizedName(name, profiles)
        if (valid === undefined) {
          set({ problem: 'name' })
          return undefined
        }
        const id = newId()
        save([...profiles, { id, name: valid, createdAt: now() }])
        return id
      },
      rename: (id, name) => {
        const { profiles } = get()
        const valid = normalizedName(name, profiles, id)
        if (valid === undefined) {
          set({ problem: 'name' })
          return
        }
        save(profiles.map((p) => (p.id === id ? { ...p, name: valid } : p)))
      },
      remove: async (id) => {
        if (id === get().activeId || id === DEFAULT_PROFILE_ID) {
          set({ problem: 'active' })
          return
        }
        const outcome = await remove(id)
        if (outcome !== 'deleted') {
          set({ problem: outcome })
          return
        }
        clearPreferenceScope(preferenceScopeOf(id))
        save(get().profiles.filter((p) => p.id !== id))
      },
      switchTo: async (id) => {
        if (id === get().activeId || !get().profiles.some((p) => p.id === id)) return
        // Reloading drops changes that are not stored yet (ADR-062): switch only when all are saved.
        if (!(await deps.flush())) {
          set({ problem: 'unsaved' })
          return
        }
        writeActiveProfileId(id)
        deps.reload()
      },
    }
  })
}
