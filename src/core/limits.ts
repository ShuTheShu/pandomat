// Size and import limits (PD-007) and reserved identifiers (PD-006).
// Single source for editor, import and engine; tests/spec/limits-consistency.test.ts keeps the JSON schemas in sync.

const MIB = 1024 * 1024

export const LIMITS = {
  worldMinSize: 3,
  worldMaxSize: 20,
  decorationMax: 400,
  statesMax: 50,
  transitionsPerStateMax: 32,
  /** One action per rule (PD-011); validation reports more as MULTIPLE_ACTIONS. */
  actionsPerTransitionMax: 1,
  /** Upper bound of the file format (schema, import): older files may hold up to 20 actions per rule. */
  actionsPerTransitionFileMax: 20,
  stateNameMaxLength: 40,
  testCasesMax: 10,
  /** Acceptor levels (PD-012): example words and their length; beds are not bound to worldMaxSize. */
  wordsMax: 63,
  wordLengthMax: 40,
  languageNotationMaxLength: 120,
  levelsPerPackMax: 100,
  hintsMax: 10,
  hintMaxLength: 500,
  titleMaxLength: 80,
  descriptionMaxLength: 2000,
  storyMaxLength: 300,
  difficultyMin: 0,
  difficultyMax: 5,
  tagsMax: 10,
  tagMaxLength: 30,
  maxStepsMin: 1,
  maxStepsMax: 100_000,
  defaultTestCaseMaxSteps: 500,
  defaultSandboxMaxSteps: 10_000,
  importFileMaxBytes: 5 * MIB,
  backupFileMaxBytes: 50 * MIB,
  jsonMaxDepth: 32,
  backupProjectsMax: 1000,
  backupCustomLevelsMax: 1000,
  backupProgressMax: 10_000,
  undoHistoryMax: 100,
} as const

/** Identifier pattern for levels, test cases, states, transitions, projects and packs. */
export const ID_PATTERN =
  /^(?!(?:constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|toLocaleString|toString|valueOf)$)[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/

/** Reserved id of the built-in terminal stop state (PD-006). */
export const STOP_STATE_ID = 'STOP'
