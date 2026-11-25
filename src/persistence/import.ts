// Reading exchange files and stored records (security-and-recovery.md "Importierte Dateien", PD-007,
// ADR-012, ADR-021): size → nesting depth → JSON.parse → format → version/migration → schema →
// semantic validation. Never eval or dynamic code; files are rejected as a whole, never partially.
import { automatonStructureErrors } from '../core/automaton'
import { error, type Diagnostic } from '../core/diagnostics'
import { validateLevel } from '../core/level'
import { LIMITS } from '../core/limits'
import type { Level, World } from '../core/types'
import { validateWorld } from '../core/world'
import {
  FORMATS,
  SCHEMA_VERSIONS,
  type AnyDocument,
  type DocumentByKind,
  type DocumentKind,
  type ProjectDocument,
} from './documents'
import * as generated from './generated/validators.js'
import { MIGRATIONS, type MigrationRegistry } from './migrations'

const FILE = { kind: 'file' } as const
const MAX_DIAGNOSTICS = 20

/**
 * `exchange`: files from outside (world, level, project, pack) must be fully valid.
 * `stored`: local data and backups may contain drafts – custom levels with level errors and
 * automata with semantic errors are work in progress; structure and worlds must still be valid.
 */
export type ValidationMode = 'exchange' | 'stored'

export interface ReadOptions {
  /** Accepted kinds; anything else is UNKNOWN_FORMAT. Defaults to all kinds. */
  readonly expected?: readonly DocumentKind[]
  readonly mode?: ValidationMode
  /** Size of the original file in bytes; computed from the text when omitted. */
  readonly byteLength?: number
  readonly migrations?: MigrationRegistry
}

export type ReadResult =
  ({ readonly ok: true } & AnyDocument) | { readonly ok: false; readonly diagnostics: readonly Diagnostic[] }

const KINDS = Object.keys(FORMATS) as DocumentKind[]

const VALIDATORS = {
  world: generated.worldFile,
  level: generated.level,
  project: generated.project,
  pack: generated.pack,
  backup: generated.backup,
} as const satisfies Record<DocumentKind, generated.GeneratedValidator>

function fail(...diagnostics: Diagnostic[]): ReadResult {
  return { ok: false, diagnostics: diagnostics.slice(0, MAX_DIAGNOSTICS) }
}

/** Largest file accepted for the given kinds (PD-007): 50 MiB only when a backup is possible. */
export function maxFileBytes(expected: readonly DocumentKind[] = KINDS): number {
  return expected.includes('backup') ? LIMITS.backupFileMaxBytes : LIMITS.importFileMaxBytes
}

/** Checked before the file is read at all. */
export function checkFileSize(
  byteLength: number,
  expected?: readonly DocumentKind[],
): Diagnostic | undefined {
  const max = maxFileBytes(expected)
  if (byteLength <= max) return undefined
  return error('FILE_TOO_LARGE', FILE, { max: `${String(max / (1024 * 1024))} MiB`, actual: byteLength })
}

/** Maximum nesting depth of arrays/objects, scanned without parsing (strings are skipped). */
export function jsonDepth(text: string): number {
  let depth = 0
  let max = 0
  let inString = false
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (inString) {
      if (c === 0x5c)
        i++ // backslash: skip the escaped character
      else if (c === 0x22) inString = false
    } else if (c === 0x22) inString = true
    else if (c === 0x7b || c === 0x5b) max = Math.max(max, ++depth)
    else if (c === 0x7d || c === 0x5d) depth--
  }
  return max
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function semanticErrors(
  kind: DocumentKind,
  doc: DocumentByKind[DocumentKind],
  mode: ValidationMode,
): Diagnostic[] {
  const worldErrors = (world: World) => validateWorld(world).filter((d) => d.severity === 'error')
  const levelErrors = (level: Level): Diagnostic[] =>
    mode === 'exchange'
      ? [...validateLevel(level).errors]
      : level.testCases.flatMap((tc) =>
          worldErrors(tc.world).map((d) => ({ ...d, target: { kind: 'testCase' as const, id: tc.id } })),
        )
  const projectErrors = (project: ProjectDocument): Diagnostic[] => [
    ...(project.world === undefined ? [] : worldErrors(project.world)),
    ...automatonStructureErrors(project.automaton),
  ]
  switch (kind) {
    case 'world':
      return worldErrors((doc as DocumentByKind['world']).world)
    case 'level':
      return levelErrors(doc as Level)
    case 'project':
      return projectErrors(doc as ProjectDocument)
    case 'pack':
      return (doc as DocumentByKind['pack']).levels.flatMap(levelErrors)
    case 'backup': {
      const backup = doc as DocumentByKind['backup']
      return [
        ...backup.projects.flatMap(projectErrors),
        ...backup.customLevels.flatMap(levelErrors),
        ...(backup.referenceSolutions ?? []).flatMap((r) => automatonStructureErrors(r.automaton)),
      ]
    }
  }
}

/** Validates an already parsed value (used for files and for records loaded from IndexedDB). */
export function readValue(value: unknown, options: ReadOptions = {}): ReadResult {
  const expected = options.expected ?? KINDS
  if (!isRecord(value) || typeof value.format !== 'string') return fail(error('UNKNOWN_FORMAT', FILE))
  const kind = KINDS.find((k) => FORMATS[k] === value.format)
  if (kind === undefined || !expected.includes(kind))
    return fail(error('UNKNOWN_FORMAT', FILE, { format: value.format.slice(0, 40) }))

  let current: unknown = value
  const supported = SCHEMA_VERSIONS[kind]
  const version = value.schemaVersion
  if (typeof version === 'number' && Number.isInteger(version)) {
    if (version > supported) return fail(error('UNSUPPORTED_SCHEMA_VERSION', FILE, { version, supported }))
    const steps = (options.migrations ?? MIGRATIONS)[kind]
    for (let v = version; v < supported; v++) {
      const step = steps[v]
      if (step === undefined) break // left to the schema: reports the wrong version
      current = step(current)
    }
  }

  const validate = VALIDATORS[kind]
  if (!validate(current)) {
    const first = validate.errors?.[0]
    return fail(
      error('SCHEMA_VIOLATION', FILE, {
        path: first === undefined || first.instancePath === '' ? '/' : first.instancePath,
        keyword: first?.keyword ?? '',
      }),
    )
  }
  const doc = current as DocumentByKind[typeof kind]
  const errors = semanticErrors(kind, doc, options.mode ?? 'exchange')
  if (errors.length > 0) return fail(...errors)
  return { ok: true, kind, document: doc } as ReadResult
}

/** Reads a file's text: size before parsing, depth before any further processing (PD-007). */
export function readDocument(text: string, options: ReadOptions = {}): ReadResult {
  const size = options.byteLength ?? new TextEncoder().encode(text).length
  const tooLarge = checkFileSize(size, options.expected)
  if (tooLarge !== undefined) return fail(tooLarge)
  const depth = jsonDepth(text)
  if (depth > LIMITS.jsonMaxDepth)
    return fail(error('JSON_TOO_DEEP', FILE, { max: LIMITS.jsonMaxDepth, actual: depth }))
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return fail(error('INVALID_JSON', FILE))
  }
  const result = readValue(value, options)
  // Only backups may use the larger limit, even when other kinds were also accepted.
  if (result.ok && result.kind !== 'backup') {
    const exchangeLimit = checkFileSize(size, [result.kind])
    if (exchangeLimit !== undefined) return fail(exchangeLimit)
  }
  return result
}
