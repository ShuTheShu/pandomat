// Small local preferences (e.g. "onboarding seen", PD-009). Uses localStorage where available;
// moves to the IndexedDB settings store with persistence (M6). Failures never break the app.
const PREFIX = 'panda-garden:'

export function readFlag(name: string): boolean {
  try {
    return globalThis.localStorage.getItem(PREFIX + name) === 'true'
  } catch {
    return false
  }
}

export function writeFlag(name: string, value: boolean): void {
  try {
    globalThis.localStorage.setItem(PREFIX + name, String(value))
  } catch {
    // Storage unavailable (private mode, disabled): the flag only lasts for this session.
  }
}
