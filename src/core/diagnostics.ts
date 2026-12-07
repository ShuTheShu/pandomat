// Diagnostic codes and shape (docs/specification/diagnostics-and-run-status.md).

export const RUNTIME_CODES = [
  'BLOCKED_BY_ROCK',
  'CANNOT_PUSH_BONSAI',
  'NO_BLOSSOM_HERE',
  'BLOSSOM_ALREADY_PRESENT',
  'NO_MATCHING_TRANSITION',
  'AMBIGUOUS_TRANSITION',
  'UNDECIDED_AT_END_OF_WORD',
] as const

export const AUTOMATON_CODES = [
  'LIMIT_EXCEEDED',
  'START_STATE_UNKNOWN',
  'RESERVED_STATE_ID',
  'DUPLICATE_STATE_ID',
  'DUPLICATE_TRANSITION_ID',
  'TRANSITION_FROM_STOP',
  'TRANSITION_FROM_UNKNOWN',
  'TRANSITION_TO_UNKNOWN',
  'CONDITION_ON_UNSELECTED_SENSOR',
  'CONDITION_MISSING_SENSOR',
  'EXCLUSIVE_SENSORS',
  'DUPLICATE_SENSOR',
  'OVERLAPPING_TRANSITIONS',
  'MULTIPLE_ACTIONS',
  'SENSOR_NOT_AVAILABLE',
  'INCOMPLETE_COVERAGE',
  'UNREACHABLE_STATE',
  'STOP_UNREACHABLE',
  'DUPLICATE_STATE_NAME',
  'ACCEPTOR_SENSOR_NOT_ALLOWED',
  'ACCEPTOR_ACTION_NOT_ALLOWED',
  'ACCEPTOR_STOP_NOT_ALLOWED',
  'JUMP_NOT_ALLOWED',
  'ACCEPTING_ON_MEALY',
  'SYMBOL_NOT_IN_ALPHABET',
  'ACCEPTOR_INCOMPLETE',
  'END_OF_WORD_UNDECIDED',
  'NO_ACCEPTING_STATE',
  'PATTERN_INCOMPLETE',
] as const

export const WORLD_CODES = [
  'WORLD_SIZE_OUT_OF_RANGE',
  'OBJECT_OUT_OF_BOUNDS',
  'DUPLICATE_OBJECT',
  'OVERLAP_PANDA_ROCK',
  'OVERLAP_PANDA_BONSAI',
  'OVERLAP_ROCK_BONSAI',
  'OVERLAP_ROCK_BLOSSOM',
] as const

export const LEVEL_CODES = [
  'NO_MAIN_TEST_CASE',
  'MULTIPLE_MAIN_TEST_CASES',
  'MAIN_TEST_CASE_NOT_REQUIRED',
  'DUPLICATE_TEST_CASE_ID',
  'MISSING_HALTED_NORMALLY',
  'CRITERION_OUT_OF_BOUNDS',
  'CONFLICTING_CRITERIA',
  'AUTOMATON_KIND_MISMATCH',
  'ACCEPTOR_SPEC_MISMATCH',
  'DUPLICATE_WORD',
  'WORD_SYMBOL_NOT_IN_ALPHABET',
  'NO_POSITIVE_EXAMPLE',
  'NO_NEGATIVE_EXAMPLE',
  'TASK_SPEC_MISMATCH',
  'START_KIND_MISMATCH',
  'LOCK_TARGET_MISSING',
  'QUESTION_TARGET_MISSING',
  'QUESTION_UNDEFINED',
  'START_ALREADY_SOLVES',
] as const

/** Requirements of a level that block completion, not runs (PD-034, ADR-096, ADR-101). */
export const REQUIREMENT_CODES = [
  'LOCKED_PART_CHANGED',
  'TOO_MANY_STATES',
  'PATTERN_LANGUAGE_DIFFERS',
  'GIVEN_LANGUAGE_DIFFERS',
] as const

/** Rejected editor operations (diagnostics-and-run-status.md §3a). */
export const EDITOR_CODES = ['CANNOT_REMOVE_LAST_STATE', 'READ_ONLY_PROGRAM', 'ALL_CASES_HAVE_RULES'] as const

export const IMPORT_CODES = [
  'FILE_TOO_LARGE',
  'INVALID_JSON',
  'JSON_TOO_DEEP',
  'UNKNOWN_FORMAT',
  'UNSUPPORTED_SCHEMA_VERSION',
  'SCHEMA_VIOLATION',
] as const

export const DIAGNOSTIC_CODES = [
  ...RUNTIME_CODES,
  ...AUTOMATON_CODES,
  ...WORLD_CODES,
  ...LEVEL_CODES,
  ...REQUIREMENT_CODES,
  ...EDITOR_CODES,
  ...IMPORT_CODES,
] as const

export type DiagnosticCode = (typeof DIAGNOSTIC_CODES)[number]
export type Severity = 'error' | 'warning'
export type TargetKind =
  'file' | 'world' | 'automaton' | 'state' | 'transition' | 'level' | 'testCase' | 'word'
export type DiagnosticParams = Readonly<Record<string, string | number | boolean>>

export interface DiagnosticTarget {
  readonly kind: TargetKind
  readonly id?: string
  readonly path?: string
}

export interface Diagnostic {
  readonly code: DiagnosticCode
  readonly severity: Severity
  readonly target: DiagnosticTarget
  readonly params: DiagnosticParams
}

export function error(
  code: DiagnosticCode,
  target: DiagnosticTarget,
  params: DiagnosticParams = {},
): Diagnostic {
  return { code, severity: 'error', target, params }
}

export function warning(
  code: DiagnosticCode,
  target: DiagnosticTarget,
  params: DiagnosticParams = {},
): Diagnostic {
  return { code, severity: 'warning', target, params }
}

/** Result of a validation: errors block execution, warnings do not (PD-006). */
export interface ValidationReport {
  readonly errors: readonly Diagnostic[]
  readonly warnings: readonly Diagnostic[]
}

/** Sorted, de-duplicated codes of a list of diagnostics (used by golden tests). */
export function codesOf(diagnostics: readonly Diagnostic[]): DiagnosticCode[] {
  return [...new Set(diagnostics.map((d) => d.code))].sort()
}
