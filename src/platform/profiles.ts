// Local profiles (PD-014, ADR-042): several learners at one device. Each profile has its own
// IndexedDB database; the list of profiles and the active one live in localStorage, because the app
// must know which database to open before anything else starts. The first profile keeps the
// original database name, so existing data needs no migration.
const LIST_KEY = 'panda-garden:profiles'
const ACTIVE_KEY = 'panda-garden:active-profile'
const DATABASE_PREFIX = 'panda-garden-profile-'

export const DEFAULT_PROFILE_ID = 'standard'
export const DEFAULT_DATABASE = 'panda-garden'
export const PROFILE_NAME_MAX = 30
export const PROFILES_MAX = 20

export interface ProfileInfo {
  readonly id: string
  /** Empty for the first profile until it is named. */
  readonly name: string
  readonly createdAt: string
}

export function databaseName(id: string): string {
  return id === DEFAULT_PROFILE_ID ? DEFAULT_DATABASE : `${DATABASE_PREFIX}${id}`
}

/** Prefix of the profile's preferences; the first profile keeps the unscoped keys. */
export function preferenceScopeOf(id: string): string {
  return id === DEFAULT_PROFILE_ID ? '' : `profile-${id}:`
}

const defaultProfile: ProfileInfo = { id: DEFAULT_PROFILE_ID, name: '', createdAt: '' }

function isProfile(value: unknown): value is ProfileInfo {
  if (typeof value !== 'object' || value === null) return false
  const p = value as Record<string, unknown>
  return (
    typeof p.id === 'string' &&
    /^[A-Za-z0-9-]{1,64}$/.test(p.id) &&
    typeof p.name === 'string' &&
    p.name.length <= PROFILE_NAME_MAX &&
    typeof p.createdAt === 'string'
  )
}

/** All profiles, the first profile always included; broken entries are ignored. */
export function readProfiles(): ProfileInfo[] {
  try {
    const raw = globalThis.localStorage.getItem(LIST_KEY)
    const parsed: unknown = raw === null ? [] : JSON.parse(raw)
    const list = Array.isArray(parsed) ? parsed.filter(isProfile) : []
    const unique = list.filter((p, i) => list.findIndex((q) => q.id === p.id) === i)
    return unique.some((p) => p.id === DEFAULT_PROFILE_ID) ? unique : [defaultProfile, ...unique]
  } catch {
    return [defaultProfile]
  }
}

export function writeProfiles(profiles: readonly ProfileInfo[]): void {
  try {
    globalThis.localStorage.setItem(LIST_KEY, JSON.stringify(profiles))
  } catch {
    // Without storage only the first profile exists.
  }
}

/** The active profile; falls back to the first profile when the stored one is gone. */
export function readActiveProfileId(profiles: readonly ProfileInfo[] = readProfiles()): string {
  try {
    const id = globalThis.localStorage.getItem(ACTIVE_KEY)
    return id !== null && profiles.some((p) => p.id === id) ? id : DEFAULT_PROFILE_ID
  } catch {
    return DEFAULT_PROFILE_ID
  }
}

export function writeActiveProfileId(id: string): void {
  try {
    globalThis.localStorage.setItem(ACTIVE_KEY, id)
  } catch {
    // Without storage the first profile stays active.
  }
}

/**
 * Profiles whose database exists but whose entry was lost (e.g. localStorage cleared): they are
 * listed again instead of being lost silently. Browsers without `indexedDB.databases` skip this.
 */
export async function findOrphanedProfileIds(known: readonly ProfileInfo[]): Promise<string[]> {
  try {
    const databases = await globalThis.indexedDB.databases()
    return databases
      .map((d) => d.name ?? '')
      .filter((name) => name.startsWith(DATABASE_PREFIX))
      .map((name) => name.slice(DATABASE_PREFIX.length))
      .filter((id) => /^[A-Za-z0-9-]{1,64}$/.test(id) && !known.some((p) => p.id === id))
  } catch {
    return []
  }
}

export type DeleteOutcome = 'deleted' | 'blocked' | 'failed'

/** Deletes the database of a profile; `blocked` while another tab still has it open. */
export function deleteProfileDatabase(id: string): Promise<DeleteOutcome> {
  return new Promise((resolve) => {
    try {
      const request = globalThis.indexedDB.deleteDatabase(databaseName(id))
      request.onsuccess = () => {
        resolve('deleted')
      }
      request.onerror = () => {
        resolve('failed')
      }
      request.onblocked = () => {
        resolve('blocked')
      }
    } catch {
      resolve('failed')
    }
  })
}

/** Loads the app again, now with the active profile's database. */
export function reloadApp(): void {
  globalThis.location.reload()
}
