// Program editor: one document (automaton + graph layout) shared by table and graph (ADR-009, ADR-022).
import { createStore } from 'zustand/vanilla'
import { rulesOf, type AcceptorContext } from '../core/acceptor'
import { isAcceptor, validateAutomaton, type ProgramRules } from '../core/automaton'
import {
  addState,
  addTransition,
  addTrapState,
  createAcceptor,
  createAutomaton,
  missingCases,
  setAccepting,
  setSymbolTarget,
  symbolTargetIdCount,
  nextId,
  removeState,
  removeTransition,
  renameState,
  setAction,
  setActionAt,
  moveAction,
  setCondition,
  setStartState,
  splitActions,
  splitCount,
  setTransitionTarget,
  toggleSensor,
  addAcceptorRule,
  type AutomatonEdit,
  type RuleRead,
} from '../core/automaton-commands'
import { error, type Diagnostic, type ValidationReport } from '../core/diagnostics'
import { newLockViolations } from '../core/locks'
import { parsePatternText, patternAutomaton, patternDiagnostics, PATTERN_START } from '../core/pattern'
import { STOP_STATE_ID } from '../core/limits'
import {
  completeRules,
  hasMissingCase,
  mergeOverlaps,
  setRuleCondition,
  splitOnSensor,
  type NewRuleId,
} from '../core/rule-cases'
import type { ActionId, Automaton, ConditionValue, EditLocks, SensorId, WordSymbol } from '../core/types'
import { t } from '../i18n'
import { autoLayout, placeMissing, type NodePosition } from './graph-layout'
import {
  canRedo,
  canUndo,
  commit,
  createDocumentHistory,
  redo,
  undo,
  type DocumentHistory,
} from './document-history'

export type { NodePosition } from './graph-layout'

/** Graph layout lives beside the automaton and never affects its semantics or hash (ADR-020/022). */
export interface ProgramDocument {
  readonly automaton: Automaton
  readonly layout: Readonly<Record<string, NodePosition>>
  /**
   * „Muster schreiben“ (PD-081): the learner's pattern as stored letters, possibly unfinished. The
   * automaton is then its position automaton – or, while the pattern does not parse, a start that
   * fits no word – so runs and checks work as for any acceptor.
   */
  readonly pattern?: string
}

export type Selection =
  | { readonly kind: 'state'; readonly id: string }
  | { readonly kind: 'transition'; readonly id: string }
  | undefined

export interface ProgramEditorState {
  readonly history: DocumentHistory<ProgramDocument>
  readonly selection: Selection
  readonly rejection: Diagnostic | undefined
  /** Acceptors: alphabet and level rule of the level or sandbox project (PD-012). */
  readonly acceptor?: AcceptorContext
  /** Levels without white blossoms do not offer the sensor "Bambus?" (PD-012, concept §2.4). */
  readonly hideBlossomKind?: boolean
  /** Rules of the level, e.g. one action per rule (PD-011); none in the sandbox. */
  readonly rules?: ProgramRules
  /**
   * Levels of the learning path offer only the sensors introduced so far (ADR-045); undefined means
   * every sensor (sandbox, own levels). Sensors a state already uses always stay visible.
   */
  readonly availableSensors?: readonly SensorId[]
  /** Given programs of „Was passiert?“ and „Gleich oder verschieden?“: every edit is refused (PD-034). */
  readonly readOnly?: boolean
  /** Levels with a start program: edits that break a lock are refused (ADR-096). */
  readonly start?: { readonly automaton: Automaton; readonly locks?: EditLocks }
  /** `false`: „In Einzelschritte aufteilen“ is not offered (ADR-101). */
  readonly offerSplit?: boolean
}

/** „Ohne Falle“ a new state's end of word already says Nein; „Mit Falle“ it stays open (PD-076). */
export const decidedByDefault = (context: AcceptorContext): boolean =>
  rulesOf(context).endOfWord === 'defaultReject'

/**
 * Positions of all nodes (ADR-039). Without stored positions the diagram arranges itself and
 * follows every change; once the learner moves a node, all positions are kept and new states are
 * placed next to a neighbour on a free spot.
 */
export function layoutOf(doc: ProgramDocument): Record<string, NodePosition> {
  return isAutoLayout(doc) ? autoLayout(doc.automaton) : placeMissing(doc.automaton, doc.layout)
}

/** True while the diagram arranges itself (no stored position). */
export function isAutoLayout(doc: ProgramDocument): boolean {
  return Object.keys(doc.layout).length === 0
}

/** `count` free ids of the form `${prefix}${n}`. */
function freeIds(prefix: string, existing: readonly string[], count: number): string[] {
  const used = [...existing]
  const ids: string[] = []
  for (let i = 0; i < count; i++) {
    const id = nextId(prefix, used)
    ids.push(id)
    used.push(id)
  }
  return ids
}

export function defaultStateName(id: string): string {
  return t('program.defaultStateName', { n: Number(id.replace(/\D/g, '')) || 1 })
}

/** "Zustand 1" with its one rule that stops (PD-046); an acceptor without rules when a context is given. */
export function initialProgramEditorState(acceptor?: AcceptorContext): ProgramEditorState {
  const automaton =
    acceptor === undefined
      ? completeRules(createAutomaton('s1', defaultStateName('s1')), () => 't1')
      : createAcceptor('s1', defaultStateName('s1'), decidedByDefault(acceptor))
  return {
    history: createDocumentHistory({ automaton, layout: {} }),
    selection: undefined,
    rejection: undefined,
    ...(acceptor === undefined ? {} : { acceptor }),
  }
}

export const currentProgram = (s: ProgramEditorState): ProgramDocument => s.history.present

/**
 * The automaton a learner's pattern runs as (PD-081): its position automaton, or – while the pattern
 * does not parse – only the start, which fits no word. Tests wait until the pattern parses.
 */
export function automatonOfPattern(text: string, context: AcceptorContext | undefined): Automaton {
  const parsed = parsePatternText(text, context?.alphabet)
  const start = t('pattern.startState')
  return parsed.ok ? patternAutomaton(parsed.node, start) : createAcceptor(PATTERN_START, start, true)
}

/** Why a program cannot run yet: its pattern does not parse (PD-081); empty for every other program. */
export function programBlocked(doc: ProgramDocument, context: AcceptorContext | undefined): Diagnostic[] {
  return doc.pattern === undefined ? [] : patternDiagnostics(doc.pattern, context?.alphabet)
}

/** A program document for a pattern (a new „Muster schreiben“ project starts empty). */
export function patternProgram(text: string, context: AcceptorContext | undefined): ProgramDocument {
  return { automaton: automatonOfPattern(text, context), layout: {}, pattern: text }
}
export const currentAutomaton = (s: ProgramEditorState): Automaton => s.history.present.automaton

const reports = new WeakMap<
  Automaton,
  {
    readonly context: AcceptorContext | undefined
    readonly rules: ProgramRules | undefined
    readonly report: ValidationReport
  }
>()
/** Memoised validation of the current automaton (graph and table show the same diagnostics). */
export function programReport(s: ProgramEditorState): ValidationReport {
  const automaton = currentAutomaton(s)
  const cached = reports.get(automaton)
  if (cached !== undefined && cached.context === s.acceptor && cached.rules === s.rules) return cached.report
  const report = validateAutomaton(automaton, s.acceptor, s.rules)
  reports.set(automaton, { context: s.acceptor, rules: s.rules, report })
  return report
}

/** Fresh rule ids for one edit, after the ids the program already uses. */
function ruleIds(a: Automaton): NewRuleId {
  const used = a.transitions.map((tr) => tr.id)
  return () => {
    const id = nextId('t', used)
    used.push(id)
    return id
  }
}

function edit(
  s: ProgramEditorState,
  fn: (a: Automaton) => AutomatonEdit,
  layout?: (doc: ProgramDocument, next: Automaton) => ProgramDocument['layout'],
  selection?: Selection,
): ProgramEditorState {
  const doc = currentProgram(s)
  if (s.readOnly === true) return { ...s, rejection: error('READ_ONLY_PROGRAM', { kind: 'automaton' }) }
  const result = fn(doc.automaton)
  if (!result.ok) return { ...s, rejection: result.diagnostic }
  const violations = (a: Automaton) =>
    s.start === undefined ? [] : newLockViolations(s.start.automaton, doc.automaton, a, s.start.locks)
  // Every case of every state keeps a rule (PD-046): cases an older file left open get one with the
  // first edit, unless that would touch a locked part.
  const completed = completeRules(result.automaton, ruleIds(result.automaton))
  const automaton =
    completed !== result.automaton && violations(completed).length === 0 ? completed : result.automaton
  const broken = violations(automaton)[0]
  if (broken !== undefined) return { ...s, rejection: broken }
  const next: ProgramDocument = {
    automaton,
    layout: layout === undefined ? doc.layout : layout(doc, automaton),
  }
  return {
    ...s,
    rejection: undefined,
    history: automaton === doc.automaton ? s.history : commit(s.history, next),
    selection: selection ?? s.selection,
  }
}

/** Adds a state named like "Zustand hinzufügen" would and applies `then` with its id, as one edit. */
function withNewState(
  s: ProgramEditorState,
  then: (a: Automaton, stateId: string) => AutomatonEdit,
): ProgramEditorState {
  const id = nextId(
    's',
    currentAutomaton(s).states.map((st) => st.id),
  )
  const decided = s.acceptor !== undefined && decidedByDefault(s.acceptor)
  return edit(s, (a) => {
    const added = addState(a, id, defaultStateName(id), decided)
    return added.ok ? then(added.automaton, id) : added
  })
}

/** Keeps a selection only while its element exists. */
function validSelection(selection: Selection, a: Automaton): Selection {
  if (selection === undefined) return undefined
  if (selection.kind === 'state') return a.states.some((st) => st.id === selection.id) ? selection : undefined
  return a.transitions.some((tr) => tr.id === selection.id) ? selection : undefined
}

export interface ProgramEditorActions {
  addState(): void
  renameState(id: string, name: string): void
  removeState(id: string): void
  setStart(id: string): void
  toggleSensor(stateId: string, sensor: SensorId): void
  addTransition(from: string, to?: string): void
  removeTransition(id: string): void
  setTarget(id: string, to: string): void
  /** "Neuer Zustand …" in the target choice (ADR-045): adds a state and makes it the target, one undo step. */
  setTargetToNewState(id: string): void
  setCondition(id: string, sensor: SensorId, value: ConditionValue): void
  /** Replaces the actions of a rule by one action; `undefined` means "no action". */
  setAction(id: string, action: ActionId | undefined): void
  /** Sets, appends (index = length) or removes (`undefined`) one action of a rule's sequence. */
  setActionAt(id: string, index: number, action: ActionId | undefined): void
  /** Appends one action to a rule's current sequence (the add buttons, ADR-103). */
  appendAction(id: string, action: ActionId): void
  /** Moves one action of a rule's sequence to another position („nach oben“/„nach unten“). */
  moveAction(id: string, from: number, to: number): void
  /** Splits a rule with several actions into a chain of single-action steps (PD-011). */
  splitActions(id: string): void
  moveNode(id: string, position: NodePosition, gesture?: string): void
  /** Arranges the diagram automatically again; it then follows every change (ADR-039). */
  arrange(): void
  /** Acceptors: Ja (`true`), Nein (`false`) or open (`undefined`) at the end of the word. */
  setAccepting(id: string, accepting: boolean | undefined): void
  /** Acceptors: table cell "bei ‹Zeichen›" (target state, or no rule). */
  setSymbolTarget(stateId: string, symbol: WordSymbol, to: string | undefined): void
  /** Acceptors: "Neuer Zustand …" in a table cell, like `setTargetToNewState`. */
  setSymbolTargetToNewState(stateId: string, symbol: WordSymbol): void
  /** Nondeterministic acceptors: „+ Regel“ for a symbol or a jump (PD-079). */
  addAcceptorRule(stateId: string, read: RuleRead, to: string): void
  /** Nondeterministic acceptors: „+ Regel“ with „Neuer Zustand …“ as the target. */
  addAcceptorRuleToNewState(stateId: string, read: RuleRead): void
  /** Acceptors: "Fangzustand ergänzen" for every missing rule. */
  addTrapState(): void
  /** Sandbox acceptors: another alphabet or level rule; the automaton stays as it is. */
  setAcceptorContext(context: AcceptorContext): void
  /** „Muster schreiben“ (PD-081): the pattern changes, its automaton with it; one undo step. */
  setPattern(text: string): void
  select(selection: Selection): void
  undo(): void
  redo(): void
  dismissRejection(): void
}

export type ProgramEditorStore = ProgramEditorState & ProgramEditorActions

export const programUndoAvailable = (s: ProgramEditorState): boolean => canUndo(s.history)
export const programRedoAvailable = (s: ProgramEditorState): boolean => canRedo(s.history)

export function createProgramEditorStore(initial: ProgramEditorState = initialProgramEditorState()) {
  return createStore<ProgramEditorStore>()((set) => {
    const update = (fn: (s: ProgramEditorState) => ProgramEditorState) => {
      set((s) => fn(s))
    }
    return {
      ...initial,
      addState: () => {
        update((s) => {
          const a = currentAutomaton(s)
          const id = nextId(
            's',
            a.states.map((st) => st.id),
          )
          const decided = s.acceptor !== undefined && decidedByDefault(s.acceptor)
          return edit(s, (x) => addState(x, id, defaultStateName(id), decided), undefined, {
            kind: 'state',
            id,
          })
        })
      },
      renameState: (id, name) => {
        update((s) => edit(s, (a) => renameState(a, id, name)))
      },
      removeState: (id) => {
        update((s) => {
          const next = edit(
            s,
            (a) => removeState(a, id),
            (doc) => Object.fromEntries(Object.entries(doc.layout).filter(([key]) => key !== id)),
          )
          return { ...next, selection: validSelection(next.selection, currentAutomaton(next)) }
        })
      },
      setStart: (id) => {
        update((s) => edit(s, (a) => setStartState(a, id)))
      },
      toggleSensor: (stateId, sensor) => {
        update((s) =>
          edit(s, (a) => {
            const toggled = toggleSensor(a, stateId, sensor)
            if (!toggled.ok || isAcceptor(a)) return toggled
            // PD-046: one rule per answer when a sensor comes, merged rules when it goes.
            const selected = toggled.automaton.states.find((st) => st.id === stateId)?.selectedSensors ?? []
            const ids = ruleIds(toggled.automaton)
            return selected.includes(sensor)
              ? splitOnSensor(toggled.automaton, stateId, sensor, ids)
              : { ok: true, automaton: mergeOverlaps(toggled.automaton, stateId, ids) }
          }),
        )
      },
      addTransition: (from, to) => {
        update((s) => {
          const a = currentAutomaton(s)
          if (!isAcceptor(a) && !hasMissingCase(a, from)) {
            // Every case has its rule (PD-046). A new arrow in the diagram leads the first rule that
            // does nothing yet to the target; otherwise the arrow cannot be drawn.
            const free = a.transitions.find(
              (tr) => tr.from === from && tr.actions.length === 0 && tr.to === STOP_STATE_ID,
            )
            if (to === undefined || to === STOP_STATE_ID) return s
            if (free === undefined) {
              return { ...s, rejection: error('ALL_CASES_HAVE_RULES', { kind: 'state', id: from }) }
            }
            return edit(s, (x) => setTransitionTarget(x, free.id, to), undefined, {
              kind: 'transition',
              id: free.id,
            })
          }
          const id = nextId(
            't',
            a.transitions.map((tr) => tr.id),
          )
          // A rule for a case an older file left open stops by default, like every new rule (PD-046).
          const target = to ?? (isAcceptor(a) ? from : STOP_STATE_ID)
          return edit(s, (x) => addTransition(x, id, from, target, s.acceptor?.alphabet), undefined, {
            kind: 'transition',
            id,
          })
        })
      },
      removeTransition: (id) => {
        update((s) => {
          const next = edit(s, (a) => removeTransition(a, id))
          return { ...next, selection: validSelection(next.selection, currentAutomaton(next)) }
        })
      },
      setTarget: (id, to) => {
        update((s) => edit(s, (a) => setTransitionTarget(a, id, to)))
      },
      setTargetToNewState: (id) => {
        update((s) => withNewState(s, (a, stateId) => setTransitionTarget(a, id, stateId)))
      },
      setCondition: (id, sensor, value) => {
        update((s) =>
          edit(s, (a) =>
            isAcceptor(a)
              ? setCondition(a, id, sensor, value)
              : setRuleCondition(a, id, sensor, value, ruleIds(a)),
          ),
        )
      },
      setAction: (id, action) => {
        update((s) => edit(s, (a) => setAction(a, id, action)))
      },
      setActionAt: (id, index, action) => {
        update((s) => edit(s, (a) => setActionAt(a, id, index, action)))
      },
      moveAction: (id, from, to) => {
        update((s) => edit(s, (a) => moveAction(a, id, from, to)))
      },
      appendAction: (id, action) => {
        update((s) =>
          edit(s, (a) => {
            const length = a.transitions.find((x) => x.id === id)?.actions.length ?? 0
            return setActionAt(a, id, length, action)
          }),
        )
      },
      splitActions: (id) => {
        update((s) => {
          const a = currentAutomaton(s)
          const rule = a.transitions.find((x) => x.id === id)
          const count = splitCount(a, id)
          if (rule === undefined || count === 0 || s.offerSplit === false) return s
          const stateIds = freeIds(
            's',
            a.states.map((st) => st.id),
            count,
          )
          const transitionIds = freeIds(
            't',
            a.transitions.map((tr) => tr.id),
            count,
          )
          const source = a.states.find((st) => st.id === rule.from)?.name ?? rule.from
          const short = source.length > 24 ? `${source.slice(0, 23)}…` : source
          const stateNames = stateIds.map((_, i) => t('program.splitStateName', { state: short, n: i + 2 }))
          return edit(
            s,
            (x) => splitActions(x, id, { stateIds, stateNames, transitionIds }),
            // An arranged diagram keeps arranging itself; a hand-made one keeps its positions and
            // gets the helper states next to their neighbours.
            (doc, next) => (isAutoLayout(doc) ? {} : placeMissing(next, layoutOf(doc))),
          )
        })
      },
      moveNode: (id, position, gesture) => {
        update((s) => {
          if (s.readOnly === true) return s
          const doc = currentProgram(s)
          const rounded = { x: Math.round(position.x), y: Math.round(position.y) }
          const current = layoutOf(doc)
          const old = current[id]
          if (old?.x === rounded.x && old.y === rounded.y) return s
          // The first move keeps every position as shown, so no other state jumps (ADR-039).
          return {
            ...s,
            history: commit(s.history, { ...doc, layout: { ...current, [id]: rounded } }, gesture),
          }
        })
      },
      arrange: () => {
        update((s) => {
          const doc = currentProgram(s)
          if (isAutoLayout(doc) || s.readOnly === true) return s
          return { ...s, history: commit(s.history, { ...doc, layout: {} }) }
        })
      },
      setAccepting: (id, accepting) => {
        update((s) => edit(s, (a) => setAccepting(a, id, accepting)))
      },
      setSymbolTarget: (stateId, symbol, to) => {
        update((s) => {
          const alphabet = s.acceptor?.alphabet ?? ['none', 'pink']
          const a = currentAutomaton(s)
          const ids = freeIds(
            't',
            a.transitions.map((tr) => tr.id),
            symbolTargetIdCount(alphabet),
          )
          return edit(s, (x) => setSymbolTarget(x, stateId, symbol, to, alphabet, ids))
        })
      },
      addAcceptorRule: (stateId, read, to) => {
        update((s) => {
          const id = nextId(
            't',
            currentAutomaton(s).transitions.map((tr) => tr.id),
          )
          return edit(s, (a) => addAcceptorRule(a, id, stateId, to, read))
        })
      },
      addAcceptorRuleToNewState: (stateId, read) => {
        update((s) => {
          const id = nextId(
            't',
            currentAutomaton(s).transitions.map((tr) => tr.id),
          )
          return withNewState(s, (a, to) => addAcceptorRule(a, id, stateId, to, read))
        })
      },
      setSymbolTargetToNewState: (stateId, symbol) => {
        update((s) => {
          const alphabet = s.acceptor?.alphabet ?? ['none', 'pink']
          const ids = freeIds(
            't',
            currentAutomaton(s).transitions.map((tr) => tr.id),
            symbolTargetIdCount(alphabet),
          )
          return withNewState(s, (a, to) => setSymbolTarget(a, stateId, symbol, to, alphabet, ids))
        })
      },
      addTrapState: () => {
        update((s) => {
          const alphabet = s.acceptor?.alphabet ?? ['none', 'pink']
          const a = currentAutomaton(s)
          const missing = missingCases(a, alphabet).length
          if (missing === 0) return s
          const stateId = nextId(
            's',
            a.states.map((st) => st.id),
          )
          const transitionIds = freeIds(
            't',
            a.transitions.map((tr) => tr.id),
            missing + 1,
          )
          return edit(
            s,
            (x) =>
              addTrapState(x, alphabet, { stateId, stateName: t('program.trapStateName'), transitionIds }),
            (doc, next) => (isAutoLayout(doc) ? {} : placeMissing(next, layoutOf(doc))),
            { kind: 'state', id: stateId },
          )
        })
      },
      setAcceptorContext: (context) => {
        // A pattern's automaton depends on the alphabet (a letter outside it does not parse), so
        // every version of the pattern is derived again – undo then finds matching automata.
        const derive = (doc: ProgramDocument): ProgramDocument =>
          doc.pattern === undefined ? doc : { ...doc, automaton: automatonOfPattern(doc.pattern, context) }
        update((s) => ({
          ...s,
          acceptor: context,
          history:
            currentProgram(s).pattern === undefined
              ? s.history
              : {
                  ...s.history,
                  past: s.history.past.map(derive),
                  present: derive(s.history.present),
                  future: s.history.future.map(derive),
                },
        }))
      },
      select: (selection) => {
        update((s) => ({ ...s, selection: validSelection(selection, currentAutomaton(s)) }))
      },
      setPattern: (text) => {
        update((s) => {
          if (s.readOnly === true)
            return { ...s, rejection: error('READ_ONLY_PROGRAM', { kind: 'automaton' }) }
          const doc = currentProgram(s)
          if (doc.pattern === text) return s
          const next: ProgramDocument = {
            automaton: automatonOfPattern(text, s.acceptor),
            layout: {},
            pattern: text,
          }
          return { ...s, rejection: undefined, selection: undefined, history: commit(s.history, next) }
        })
      },
      undo: () => {
        update((s) => {
          const history = undo(s.history)
          return {
            ...s,
            history,
            rejection: undefined,
            selection: validSelection(s.selection, history.present.automaton),
          }
        })
      },
      redo: () => {
        update((s) => {
          const history = redo(s.history)
          return {
            ...s,
            history,
            rejection: undefined,
            selection: validSelection(s.selection, history.present.automaton),
          }
        })
      },
      dismissRejection: () => {
        update((s) => ({ ...s, rejection: undefined }))
      },
    }
  })
}
