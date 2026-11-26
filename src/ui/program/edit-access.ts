// What the program views may offer for editing (PD-034, ADR-096, ADR-101): a read-only given program,
// edit locks of a start program and the „geändert“ badges. The store refuses forbidden edits anyway;
// this only decides where a control is shown and where the value is plain text.
import { useMemo } from 'react'
import { changedTargets, kindEditable, ruleLocked, stateLocked } from '../../core/locks'
import type { Automaton, EditKind, Transition } from '../../core/types'
import { useProgramEditor, type ProgramEditorStoreApi } from '../../state/hooks'
import type { ProgramEditorState } from '../../state/program-editor'

type Rule = Pick<Transition, 'id' | 'from'>

export interface EditAccess {
  /** Given program: nothing can be edited, every value is text (no lock marks). */
  readonly readOnly: boolean
  /** The start program the badges compare with, if the level has one. */
  readonly start: Automaton | undefined
  /** True if this kind of change is allowed anywhere. */
  kind(kind: EditKind): boolean
  /** True if this kind of change is allowed for this state (not locked as a whole). */
  state(stateId: string, kind: EditKind): boolean
  /** True if this kind of change is allowed for this rule (rule and state not locked). */
  rule(rule: Rule, kind: EditKind): boolean
  /** The state or rule is locked as a whole (shown with „gesperrt“). */
  stateLocked(stateId: string): boolean
  ruleLocked(rule: Rule): boolean
  /**
   * A value that is text because of a lock gets a lock mark. A read-only program needs none, nor
   * does a part of a state or rule locked as a whole: its badge or sentence says „gesperrt“.
   */
  marked(editable: boolean, part?: { readonly stateId?: string; readonly rule?: Rule }): boolean
  /** „In Einzelschritte aufteilen“ is offered for this rule. */
  split(rule: Rule): boolean
  /** The rule differs from the start program. */
  ruleChanged(ruleId: string): boolean
  /** The state differs from the start program, or a rule of the start program left it. */
  stateChanged(stateId: string): boolean
  /** Another start state than in the start program. */
  startChanged(): boolean
}

const changedCache = new WeakMap<Automaton, { start: Automaton; changed: Set<string> }>()

/** `changedTargets`, cached per program: every cell of a table asks. */
function changedOf(start: Automaton, current: Automaton): Set<string> {
  const cached = changedCache.get(current)
  if (cached?.start === start) return cached.changed
  const changed = changedTargets(start, current)
  changedCache.set(current, { start, changed })
  return changed
}

export function editAccess(
  s: Pick<ProgramEditorState, 'readOnly' | 'start' | 'offerSplit'>,
  current: Automaton,
): EditAccess {
  const readOnly = s.readOnly === true
  const locks = s.start?.locks
  const start = s.start?.automaton
  const changed = start === undefined ? new Set<string>() : changedOf(start, current)
  const kind = (k: EditKind) => !readOnly && kindEditable(locks, k)
  const state = (id: string, k: EditKind) => kind(k) && !stateLocked(locks, id)
  const rule = (r: Rule, k: EditKind) => kind(k) && !ruleLocked(locks, r)
  const ruleChanged = (id: string) => changed.has(`transition:${id}`)
  return {
    readOnly,
    start,
    kind,
    state,
    rule,
    stateLocked: (id) => stateLocked(locks, id),
    ruleLocked: (r) => ruleLocked(locks, r),
    marked: (editable, part) =>
      !readOnly &&
      !editable &&
      !(part?.stateId !== undefined && stateLocked(locks, part.stateId)) &&
      !(part?.rule !== undefined && ruleLocked(locks, part.rule)),
    // Splitting adds helper states and rules and changes actions and targets.
    split: (r) =>
      s.offerSplit !== false &&
      rule(r, 'actions') &&
      rule(r, 'targets') &&
      kind('addStates') &&
      kind('addRules'),
    ruleChanged,
    stateChanged: (id) =>
      changed.has(`state:${id}`) ||
      (start?.transitions.some(
        (t) =>
          t.from === id && ruleChanged(t.id) && current.transitions.find((x) => x.id === t.id)?.from !== id,
      ) ??
        false),
    startChanged: () => changed.has('automaton:'),
  }
}

/** Access for the current program of `store`, recomputed only when one of its inputs changes. */
export function useEditAccess(store: ProgramEditorStoreApi, automaton: Automaton): EditAccess {
  const readOnly = useProgramEditor(store, (s) => s.readOnly)
  const start = useProgramEditor(store, (s) => s.start)
  const offerSplit = useProgramEditor(store, (s) => s.offerSplit)
  return useMemo(
    () =>
      editAccess(
        {
          ...(readOnly === undefined ? {} : { readOnly }),
          ...(start === undefined ? {} : { start }),
          ...(offerSplit === undefined ? {} : { offerSplit }),
        },
        automaton,
      ),
    [readOnly, start, offerSplit, automaton],
  )
}
