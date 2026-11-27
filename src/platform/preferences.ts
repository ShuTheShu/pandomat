// Small local preferences (e.g. "onboarding seen", PD-009). Uses localStorage where available;
// failures never break the app. Learning preferences belong to the active profile (PD-014); device
// preferences such as "Bewegung reduzieren" hold for everyone at this device.
const PREFIX = 'panda-garden:'

let profileScope = ''

/** Called once at start-up with the active profile; the first profile keeps the unscoped keys. */
export function setPreferenceScope(scope: string): void {
  profileScope = scope
}

export type PreferenceScope = 'profile' | 'device'

const key = (name: string, scope: PreferenceScope): string =>
  PREFIX + (scope === 'profile' ? profileScope : '') + name

export function readFlag(name: string, scope: PreferenceScope = 'profile'): boolean {
  try {
    return globalThis.localStorage.getItem(key(name, scope)) === 'true'
  } catch {
    return false
  }
}

export function writeFlag(name: string, value: boolean, scope: PreferenceScope = 'profile'): void {
  try {
    globalThis.localStorage.setItem(key(name, scope), String(value))
  } catch {
    // Storage unavailable (private mode, disabled): the flag only lasts for this session.
  }
}

/** A short text preference; `undefined` if unset or storage is unavailable. */
export function readText(name: string, scope: PreferenceScope = 'profile'): string | undefined {
  try {
    return globalThis.localStorage.getItem(key(name, scope)) ?? undefined
  } catch {
    return undefined
  }
}

export function writeText(name: string, value: string, scope: PreferenceScope = 'profile'): void {
  try {
    globalThis.localStorage.setItem(key(name, scope), value)
  } catch {
    // Storage unavailable: the choice only lasts for this session.
  }
}

/** Removes every preference of a profile scope (profile deleted). */
export function clearPreferenceScope(scope: string): void {
  if (scope === '') return
  try {
    const storage = globalThis.localStorage
    const doomed: string[] = []
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i)
      if (k?.startsWith(PREFIX + scope) === true) doomed.push(k)
    }
    for (const k of doomed) storage.removeItem(k)
  } catch {
    // Nothing to clean up without storage.
  }
}
