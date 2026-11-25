// Content hashes over canonical forms (ADR-020), computed with the Web Crypto API
// (browser, Android WebView and Node >= 20).
import { canonicalAutomaton, canonicalJson, canonicalLevel, canonicalWorld } from '../core/canonical'
import type { Automaton, Level, World } from '../core/types'

export async function contentHash(canonical: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical))
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  return `sha256:${hex}`
}

/** Semantic hash: independent of state names, editor layout and ordering of states/transitions. */
export function automatonHash(automaton: Automaton): Promise<string> {
  return contentHash(canonicalJson(canonicalAutomaton(automaton, { semantic: true })))
}

export function levelHash(level: Level): Promise<string> {
  return contentHash(canonicalJson(canonicalLevel(level)))
}

export function worldHash(world: World): Promise<string> {
  return contentHash(canonicalJson(canonicalWorld(world)))
}
