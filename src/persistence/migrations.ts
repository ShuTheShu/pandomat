// Schema migrations (ADR-021): pure functions `vN -> vN+1` per document kind. All formats are at
// version 1, so the registry is empty; the first format change adds its step here together with
// before/after fixtures in fixtures/migrations/.
import type { DocumentKind } from './documents'

export type Migration = (document: unknown) => unknown

/** Per kind: source version -> migration to the next version. */
export type MigrationRegistry = Readonly<Record<DocumentKind, Readonly<Record<number, Migration>>>>

export const MIGRATIONS: MigrationRegistry = {
  world: {},
  level: {},
  project: {},
  pack: {},
  backup: {},
}
