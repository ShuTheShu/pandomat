// Pure editing commands for levels (PD-002, PD-005, PD-007, level-and-project-model.md §2/§5).
// Rules kept by every command: exactly one main test world, always required; `haltedNormally`
// stays in every test world; limits from PD-007. Unknown ids are programming errors.
import { normalizeAlphabet, wordKey, wordsUpTo } from './acceptor'
import { canonicalJson, canonicalLevel } from './canonical'
import { error, type Diagnostic, type DiagnosticCode } from './diagnostics'
import { LIMITS } from './limits'
import {
  levelMode,
  type AcceptorSpec,
  type AcceptorStage,
  type Level,
  type LevelMetadata,
  type LevelMode,
  type SuccessCriterion,
  type TestCase,
  type Verdict,
  type Word,
  type WordEntry,
  type WordSymbol,
  type World,
} from './types'

export type LevelEdit =
  { readonly ok: true; readonly level: Level } | { readonly ok: false; readonly diagnostic: Diagnostic }

const ok = (level: Level): LevelEdit => ({ ok: true, level })
const reject = (code: DiagnosticCode, id: string, params: Diagnostic['params'] = {}): LevelEdit => ({
  ok: false,
  diagnostic: error(code, { kind: 'testCase', id }, params),
})
const limit = (name: string, max: number, target: Diagnostic['target']): LevelEdit => ({
  ok: false,
  diagnostic: error('LIMIT_EXCEEDED', target, { limit: name, actual: max + 1, max }),
})

export const DEFAULT_MAX_STEPS = LIMITS.defaultTestCaseMaxSteps

function testCase(level: Level, id: string): TestCase {
  const tc = level.testCases.find((x) => x.id === id)
  if (tc === undefined) throw new Error(`level command: unknown test case ${id}`)
  return tc
}

const mapTestCase = (level: Level, id: string, fn: (tc: TestCase) => TestCase): Level => {
  testCase(level, id)
  return { ...level, testCases: level.testCases.map((tc) => (tc.id === id ? fn(tc) : tc)) }
}

export function createLevel(id: string, title: string, mainName: string, world: World): Level {
  return {
    format: 'panda-garden-level',
    schemaVersion: 1,
    id,
    revision: 1,
    metadata: { title, description: '', difficulty: 1 },
    testCases: [
      {
        id: 'main',
        name: mainName,
        role: 'main',
        required: true,
        visibility: 'visible',
        world,
        successCriteria: { all: [{ type: 'haltedNormally' }] },
        maxSteps: DEFAULT_MAX_STEPS,
      },
    ],
    hints: [],
  }
}

/** "Als eigenes Level kopieren": new id, revision 1, origin noted (PD-002). */
export function copyLevel(level: Level, id: string): Level {
  return { ...level, id, revision: 1, sourceLevel: { id: level.id, revision: level.revision } }
}

export function setMetadata(level: Level, patch: Partial<LevelMetadata>): LevelEdit {
  const metadata = { ...level.metadata, ...patch }
  const target = { kind: 'level', id: level.id } as const
  const title = metadata.title.trim()
  if (title.length === 0 || title.length > LIMITS.titleMaxLength)
    return limit('titleMaxLength', LIMITS.titleMaxLength, target)
  if (metadata.description.length > LIMITS.descriptionMaxLength) {
    return limit('descriptionMaxLength', LIMITS.descriptionMaxLength, target)
  }
  if (
    !Number.isInteger(metadata.difficulty) ||
    metadata.difficulty < LIMITS.difficultyMin ||
    metadata.difficulty > LIMITS.difficultyMax
  ) {
    return limit('difficulty', LIMITS.difficultyMax, target)
  }
  if ((metadata.story?.length ?? 0) > LIMITS.storyMaxLength)
    return limit('storyMaxLength', LIMITS.storyMaxLength, target)
  const story = metadata.story?.trim()
  const next: { -readonly [K in keyof LevelMetadata]: LevelMetadata[K] } = { ...metadata, title }
  // An empty story is stored as absent.
  if (story === undefined || story.length === 0) delete next.story
  else next.story = story
  return ok({ ...level, metadata: next })
}

/** Program or direct control (ADR-035); `program` is stored as the absent default. */
export function setMode(level: Level, mode: LevelMode): Level {
  const next: { -readonly [K in keyof Level]: Level[K] } = { ...level }
  if (mode === 'program') delete next.mode
  else {
    next.mode = mode
    // Only programs have rules; direct control and acceptors do not (PD-011).
    delete next.maxActionsPerRule
  }
  return next
}

/** "Nur eine Aktion pro Regel" (PD-011): `undefined` allows action sequences again. */
export function setMaxActionsPerRule(level: Level, max: number | undefined): LevelEdit {
  const next: { -readonly [K in keyof Level]: Level[K] } = { ...level }
  if (max === undefined) delete next.maxActionsPerRule
  else if (!Number.isInteger(max) || max < 1 || max > LIMITS.actionsPerTransitionMax) {
    return limit('actionsPerTransitionMax', LIMITS.actionsPerTransitionMax, { kind: 'level', id: level.id })
  } else next.maxActionsPerRule = max
  return ok(next)
}

export function setHints(level: Level, hints: readonly string[]): LevelEdit {
  const target = { kind: 'level', id: level.id } as const
  if (hints.length > LIMITS.hintsMax) return limit('hintsMax', LIMITS.hintsMax, target)
  if (hints.some((h) => h.length > LIMITS.hintMaxLength))
    return limit('hintMaxLength', LIMITS.hintMaxLength, target)
  return ok({ ...level, hints: hints.map((h) => h.trim()).filter((h) => h.length > 0) })
}

export function addTestCase(level: Level, id: string, name: string, world: World): LevelEdit {
  if (level.testCases.some((tc) => tc.id === id)) throw new Error(`addTestCase: id ${id} is taken`)
  if (level.testCases.length >= LIMITS.testCasesMax) {
    return limit('testCasesMax', LIMITS.testCasesMax, { kind: 'level', id: level.id })
  }
  const main = level.testCases.find((tc) => tc.role === 'main')
  const added: TestCase = {
    id,
    name,
    role: 'additional',
    required: true,
    visibility: 'visible',
    world,
    successCriteria: { all: [{ type: 'haltedNormally' }] },
    maxSteps: main?.maxSteps ?? DEFAULT_MAX_STEPS,
  }
  return ok({ ...level, testCases: [...level.testCases, added] })
}

/** Copies world, criteria and limit of a test world (as an additional world). */
export function duplicateTestCase(level: Level, sourceId: string, id: string, name: string): LevelEdit {
  const source = testCase(level, sourceId)
  const added = addTestCase(level, id, name, source.world)
  if (!added.ok) return added
  return ok(
    mapTestCase(added.level, id, (tc) => ({
      ...tc,
      successCriteria: source.successCriteria,
      maxSteps: source.maxSteps,
    })),
  )
}

export function removeTestCase(level: Level, id: string): LevelEdit {
  if (testCase(level, id).role === 'main') return reject('NO_MAIN_TEST_CASE', id)
  return ok({ ...level, testCases: level.testCases.filter((tc) => tc.id !== id) })
}

export function renameTestCase(level: Level, id: string, name: string): LevelEdit {
  const trimmed = name.trim()
  if (trimmed.length === 0 || trimmed.length > LIMITS.titleMaxLength) {
    return limit('titleMaxLength', LIMITS.titleMaxLength, { kind: 'testCase', id })
  }
  return ok(mapTestCase(level, id, (tc) => ({ ...tc, name: trimmed })))
}

/** Makes a test world the main world; the previous main becomes an additional (still required) world. */
export function setMainTestCase(level: Level, id: string): LevelEdit {
  testCase(level, id)
  return ok({
    ...level,
    testCases: level.testCases.map((tc) =>
      tc.id === id
        ? { ...tc, role: 'main', required: true }
        : tc.role === 'main'
          ? { ...tc, role: 'additional' }
          : tc,
    ),
  })
}

export function setRequired(level: Level, id: string, required: boolean): LevelEdit {
  if (!required && testCase(level, id).role === 'main') return reject('MAIN_TEST_CASE_NOT_REQUIRED', id)
  return ok(mapTestCase(level, id, (tc) => ({ ...tc, required })))
}

export function setMaxSteps(level: Level, id: string, maxSteps: number): LevelEdit {
  if (!Number.isInteger(maxSteps) || maxSteps < LIMITS.maxStepsMin || maxSteps > LIMITS.maxStepsMax) {
    return reject('LIMIT_EXCEEDED', id, { limit: 'maxSteps', actual: maxSteps, max: LIMITS.maxStepsMax })
  }
  return ok(mapTestCase(level, id, (tc) => ({ ...tc, maxSteps })))
}

export function setTestCaseWorld(level: Level, id: string, world: World): LevelEdit {
  return ok(mapTestCase(level, id, (tc) => ({ ...tc, world })))
}

export function addCriterion(level: Level, id: string, criterion: SuccessCriterion): LevelEdit {
  const criteria = testCase(level, id).successCriteria.all
  if (criterion.type === 'haltedNormally') return ok(level)
  if (criteria.length >= 20) return reject('LIMIT_EXCEEDED', id, { limit: 'criteria', actual: 21, max: 20 })
  return ok(mapTestCase(level, id, (tc) => ({ ...tc, successCriteria: { all: [...criteria, criterion] } })))
}

export function updateCriterion(
  level: Level,
  id: string,
  index: number,
  criterion: SuccessCriterion,
): LevelEdit {
  const criteria = testCase(level, id).successCriteria.all
  const current = criteria[index]
  if (current === undefined) throw new Error(`updateCriterion: no criterion ${String(index)}`)
  if (current.type === 'haltedNormally' || criterion.type === 'haltedNormally') {
    return reject('MISSING_HALTED_NORMALLY', id)
  }
  return ok(
    mapTestCase(level, id, (tc) => ({
      ...tc,
      successCriteria: { all: criteria.map((c, i) => (i === index ? criterion : c)) },
    })),
  )
}

export function removeCriterion(level: Level, id: string, index: number): LevelEdit {
  const criteria = testCase(level, id).successCriteria.all
  const current = criteria[index]
  if (current === undefined) throw new Error(`removeCriterion: no criterion ${String(index)}`)
  if (current.type === 'haltedNormally') return reject('MISSING_HALTED_NORMALLY', id)
  return ok(
    mapTestCase(level, id, (tc) => ({
      ...tc,
      successCriteria: { all: criteria.filter((_, i) => i !== index) },
    })),
  )
}

/**
 * Canonical form of everything that decides success (test worlds, criteria, limits, roles); metadata
 * and hints excluded. A change here requires a new revision once progress exists (PD-004).
 */
export function levelSemantics(level: Level): string {
  return canonicalJson(
    // The mode decides how success is reached, so it belongs to the semantics (ADR-035).
    [
      levelMode(level),
      canonicalLevel({ ...level, metadata: { title: '', description: '', difficulty: 1 }, hints: [] })
        .testCases,
      // Words, expected verdicts, alphabet and help stage decide success of acceptor levels (PD-012).
      ...(level.acceptor === undefined ? [] : [level.acceptor]),
      // Allowing fewer actions per rule changes which programs pass (PD-011).
      ...(level.maxActionsPerRule === undefined ? [] : [{ maxActionsPerRule: level.maxActionsPerRule }]),
    ],
  )
}

// --- Acceptor levels (PD-012, concept §5.6) ---------------------------------------------------------

/** First words of a new acceptor level: the empty word (Ja) and one blossom (Nein). */
const STARTER_WORDS: readonly WordEntry[] = [
  { id: 'w1', word: [], expected: 'accept' },
  { id: 'w2', word: ['pink'], expected: 'reject' },
]

/**
 * Switches between program/direct and acceptor. An acceptor level has example words instead of test
 * worlds; switching back starts with one empty main world. The caller warns before data is lost.
 */
export function setLevelKind(level: Level, mode: LevelMode, mainName: string, world: World): Level {
  if (mode === 'acceptor') {
    if (level.acceptor !== undefined) return level
    return {
      ...setMode(level, 'acceptor'),
      testCases: [],
      acceptor: { alphabet: ['none', 'pink'], stage: 'explicit', words: STARTER_WORDS },
    }
  }
  const rest: { -readonly [K in keyof Level]: Level[K] } = { ...setMode(level, mode) }
  delete rest.acceptor
  if (level.acceptor === undefined) return rest
  return { ...rest, testCases: createLevel(level.id, '', mainName, world).testCases }
}

function editSpec(level: Level, fn: (spec: AcceptorSpec) => AcceptorSpec): Level {
  if (level.acceptor === undefined) throw new Error(`level command: ${level.id} is not an acceptor level`)
  return { ...level, acceptor: fn(level.acceptor) }
}

export function setAlphabet(level: Level, alphabet: readonly WordSymbol[]): Level {
  return editSpec(level, (s) => ({ ...s, alphabet: normalizeAlphabet(['none', ...alphabet]) }))
}

export function setStage(level: Level, stage: AcceptorStage): Level {
  return editSpec(level, (s) => ({ ...s, stage }))
}

export function setLanguageNotation(level: Level, notation: string): LevelEdit {
  if (notation.length > LIMITS.languageNotationMaxLength) {
    return limit('languageNotationMaxLength', LIMITS.languageNotationMaxLength, {
      kind: 'level',
      id: level.id,
    })
  }
  const metadata: { -readonly [K in keyof LevelMetadata]: LevelMetadata[K] } = { ...level.metadata }
  if (notation.trim() === '') delete metadata.languageNotation
  else metadata.languageNotation = notation.trim()
  return ok({ ...level, metadata })
}

const wordTarget = (id: string) => ({ kind: 'word', id }) as const

export function addWord(level: Level, id: string, word: Word, expected: Verdict): LevelEdit {
  const spec = level.acceptor
  if (spec === undefined) throw new Error(`level command: ${level.id} is not an acceptor level`)
  if (spec.words.length >= LIMITS.wordsMax)
    return limit('wordsMax', LIMITS.wordsMax, { kind: 'level', id: level.id })
  if (word.length > LIMITS.wordLengthMax) return limit('wordLengthMax', LIMITS.wordLengthMax, wordTarget(id))
  if (spec.words.some((w) => wordKey(w.word) === wordKey(word))) {
    return { ok: false, diagnostic: error('DUPLICATE_WORD', wordTarget(id)) }
  }
  return ok(editSpec(level, (s) => ({ ...s, words: [...s.words, { id, word, expected }] })))
}

export function removeWord(level: Level, id: string): Level {
  return editSpec(level, (s) => ({ ...s, words: s.words.filter((w) => w.id !== id) }))
}

export function setWordExpected(level: Level, id: string, expected: Verdict): Level {
  return editSpec(level, (s) => ({ ...s, words: s.words.map((w) => (w.id === id ? { ...w, expected } : w)) }))
}

/** The main word is the first one; it is shown when the level opens. */
export function setMainWord(level: Level, id: string): Level {
  return editSpec(level, (s) => {
    const main = s.words.find((w) => w.id === id)
    return main === undefined ? s : { ...s, words: [main, ...s.words.filter((w) => w.id !== id)] }
  })
}

/**
 * "Wörter bis Länge n ergänzen" (concept §4.2): adds every missing word up to `maxLength`, in order,
 * with the verdict "Nein" for the author to set; stops at `wordsMax`.
 */
export function addWordsUpTo(
  level: Level,
  maxLength: number,
  nextId: (taken: readonly string[]) => string,
): Level {
  return editSpec(level, (s) => {
    const words = [...s.words]
    const known = new Set(words.map((w) => wordKey(w.word)))
    for (const word of wordsUpTo(s.alphabet, maxLength)) {
      if (words.length >= LIMITS.wordsMax) break
      if (known.has(wordKey(word))) continue
      known.add(wordKey(word))
      words.push({ id: nextId(words.map((w) => w.id)), word, expected: 'reject' })
    }
    return { ...s, words }
  })
}
