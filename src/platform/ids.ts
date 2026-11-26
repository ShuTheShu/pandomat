// Random ids for projects, levels, packs and profiles. `crypto.randomUUID` exists only in secure
// contexts (https, localhost). Opened over plain http in the local network – e.g. `pnpm preview
// --host` on a tablet – the app would fail at start. `crypto.getRandomValues` works everywhere, so
// it builds the same kind of id (UUID version 4) there.

/** A random UUID (version 4), also outside secure contexts. */
export function randomId(): string {
  if (typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID()
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40 // version 4
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80 // variant RFC 9562
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
