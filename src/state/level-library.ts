// Level library: built-in levels (read-only, from content) and custom levels (PD-002, PD-003,
// PD-008). Custom levels and their optional reference solutions live in memory until M6.
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Diagnostic } from '../core/diagnostics'
import { copyLevel, createLevel, levelSemantics, type LevelEdit } from '../core/level-commands'
import { validateLevel } from '../core/level'
import { taskType, type Automaton, type Level } from '../core/types'
import { createWorld } from '../core/world-commands'
import { checkLevel } from '../simulation/level-checker'
import { undefinedQuestions } from '../simulation/prediction'
import { BUILTIN_LEVELS } from '../content/levels'
import { t } from '../i18n'
import { hasRecord, type ProgressStore } from './progress'
import { randomId } from '../platform/ids'

export interface LevelEntry {
  readonly level: Level
  /** Built-in levels are read-only; determined by origin, never by the file (PD-008). */
  readonly builtIn: boolean
}

export interface LevelLibraryState {
  readonly builtIn: readonly Level[]
  readonly custom: readonly Level[]
  /** Optional reference solutions of custom levels, kept outside the level file (PD-003). */
  readonly references: Readonly<Record<string, Automaton>>
  readonly rejection: Diagnostic | undefined
}

export interface LevelLibraryActions {
  /** Creates an empty custom level and returns its id. */
  createCustom(): string
  /** "Als eigenes Level kopieren"; returns the id of the copy. */
  copyAsCustom(levelId: string): string
  /** Applies an edit to a custom level; bumps the revision when success rules change after work began. */
  editCustom(levelId: string, edit: (level: Level) => LevelEdit): boolean
  deleteCustom(levelId: string): void
  /** Adds or replaces a custom level as it is (import after the user chose to). */
  putCustom(level: Level): void
  /** "Frühere Version wiederherstellen": applies an older version like an edit (revision rule). */
  restoreCustom(version: Level): void
  setReference(levelId: string, automaton: Automaton): void
  dismissRejection(): void
}

export type LevelLibraryStore = LevelLibraryState & LevelLibraryActions

export function findLevel(s: LevelLibraryState, levelId: string): LevelEntry | undefined {
  const builtIn = s.builtIn.find((l) => l.id === levelId)
  if (builtIn !== undefined) return { level: builtIn, builtIn: true }
  const custom = s.custom.find((l) => l.id === levelId)
  return custom === undefined ? undefined : { level: custom, builtIn: false }
}

export type Solvability = 'reference' | 'confirmed' | 'unconfirmed'

/**
 * Built-in levels are verified in CI ('reference'). A custom level is 'confirmed' only while its
 * stored reference solution passes every required test world of the current revision.
 */
export function solvability(s: LevelLibraryState, levelId: string): Solvability {
  const entry = findLevel(s, levelId)
  if (entry?.builtIn === true) return 'reference'
  // Predict and distinguish levels are solvable by construction: their answers are computed (PD-034).
  if (entry !== undefined && taskType(entry.level) !== 'build')
    return validateLevel(entry.level).errors.length === 0 && undefinedQuestions(entry.level).length === 0
      ? 'confirmed'
      : 'unconfirmed'
  // Own keys only: an id must never resolve to an inherited member such as `constructor`.
  const reference = Object.hasOwn(s.references, levelId) ? s.references[levelId] : undefined
  if (entry === undefined || reference === undefined) return 'unconfirmed'
  // Levels and automata are immutable: the result is cached per (level, reference) pair.
  let perLevel = solvabilityCache.get(entry.level)
  if (perLevel === undefined) {
    perLevel = new WeakMap()
    solvabilityCache.set(entry.level, perLevel)
  }
  let result = perLevel.get(reference)
  if (result === undefined) {
    const check = checkLevel(entry.level, reference)
    result = check.ok && check.check.completed ? 'confirmed' : 'unconfirmed'
    perLevel.set(reference, result)
  }
  return result
}

const solvabilityCache = new WeakMap<Level, WeakMap<Automaton, Solvability>>()

export interface LevelLibraryOptions {
  readonly builtIn?: readonly Level[]
  readonly progress: StoreApi<ProgressStore>
  readonly newId?: () => string
  /** Stored custom levels and reference solutions (loaded before the app renders). */
  readonly custom?: readonly Level[]
  readonly references?: Readonly<Record<string, Automaton>>
}

export function createLevelLibrary(options: LevelLibraryOptions): StoreApi<LevelLibraryStore> {
  const newId = options.newId ?? (() => `custom-${randomId()}`)
  return createStore<LevelLibraryStore>()((set, get) => ({
    builtIn: options.builtIn ?? BUILTIN_LEVELS,
    custom: options.custom ?? [],
    references: options.references ?? {},
    rejection: undefined,
    createCustom: () => {
      const id = newId()
      const level = createLevel(
        id,
        t('levelEditor.newLevelTitle'),
        t('levelEditor.mainWorldName'),
        createWorld(8, 8),
      )
      set({ custom: [...get().custom, level] })
      return id
    },
    copyAsCustom: (levelId) => {
      const entry = findLevel(get(), levelId)
      if (entry === undefined) throw new Error(`copyAsCustom: unknown level ${levelId}`)
      const id = newId()
      const copy = copyLevel(entry.level, id)
      const title = t('levelEditor.copyTitle', { title: entry.level.metadata.title })
      set({
        custom: [...get().custom, { ...copy, metadata: { ...copy.metadata, title: title.slice(0, 80) } }],
      })
      return id
    },
    editCustom: (levelId, edit) => {
      const level = get().custom.find((l) => l.id === levelId)
      if (level === undefined) throw new Error(`editCustom: ${levelId} is not a custom level`)
      const result = edit(level)
      if (!result.ok) {
        set({ rejection: result.diagnostic })
        return false
      }
      let next = result.level
      if (next === level) return true
      // PD-004: progress of a revision must not silently carry over to changed success rules.
      const semanticChange = levelSemantics(next) !== levelSemantics(level)
      if (semanticChange && hasRecord(options.progress.getState(), level.id, level.revision)) {
        next = { ...next, revision: level.revision + 1 }
      }
      set({ custom: get().custom.map((l) => (l.id === levelId ? next : l)), rejection: undefined })
      return true
    },
    deleteCustom: (levelId) => {
      const references = Object.fromEntries(Object.entries(get().references).filter(([id]) => id !== levelId))
      set({ custom: get().custom.filter((l) => l.id !== levelId), references })
    },
    putCustom: (level) => {
      if (get().builtIn.some((l) => l.id === level.id))
        throw new Error(`putCustom: ${level.id} is a built-in level id`)
      const exists = get().custom.some((l) => l.id === level.id)
      set({
        custom: exists ? get().custom.map((l) => (l.id === level.id ? level : l)) : [...get().custom, level],
      })
    },
    restoreCustom: (version) => {
      get().editCustom(version.id, (current) => ({
        ok: true,
        level: { ...version, revision: current.revision },
      }))
    },
    setReference: (levelId, automaton) => {
      if (get().custom.every((l) => l.id !== levelId))
        throw new Error(`setReference: ${levelId} is not a custom level`)
      set({ references: { ...get().references, [levelId]: automaton } })
    },
    dismissRejection: () => {
      set({ rejection: undefined })
    },
  }))
}
