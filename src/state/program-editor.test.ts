// Program editor rules (ADR-009, ADR-022, ADR-039, PD-011, PD-012, PD-034, PD-046): read-only given
// programs, one undo step per user action, acceptor table cells, splitting and layout edge cases.
import { describe, expect, it } from 'vitest'
import { createAcceptor } from '../core/automaton-commands'
import { LIMITS } from '../core/limits'
import { nfaVerdict } from '../core/nfa'
import { PATTERN_START } from '../core/pattern'
import type { Automaton } from '../core/types'
import {
  createProgramEditorStore,
  currentAutomaton,
  currentProgram,
  defaultStateName,
  initialProgramEditorState,
  layoutOf,
  patternProgram,
  programUndoAvailable,
  type ProgramDocument,
} from './program-editor'
import { programEditorStateFrom } from './projects'

const fromDocument = (doc: ProgramDocument) => createProgramEditorStore(programEditorStateFrom(doc))

/** One state that moves, turns and moves again in a single rule (an older file, PD-011). */
const threeActions = (name = 'Zustand 1'): Automaton => ({
  startStateId: 's1',
  states: [{ id: 's1', name, selectedSensors: [] }],
  transitions: [{ id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: ['move', 'turnLeft', 'move'] }],
})

describe('given programs (PD-034)', () => {
  it('refuses every edit of a read-only program and keeps its layout', () => {
    const doc: ProgramDocument = { automaton: threeActions(), layout: { s1: { x: 0, y: 0 } } }
    const store = createProgramEditorStore({ ...programEditorStateFrom(doc), readOnly: true })
    const s = () => store.getState()
    s().addState()
    expect(s().rejection?.code).toBe('READ_ONLY_PROGRAM')
    s().setAction('t1', 'turnRight')
    s().moveNode('s1', { x: 300, y: 300 })
    s().arrange()
    expect(currentProgram(s())).toBe(doc)
    expect(programUndoAvailable(s())).toBe(false)
  })
})

describe('one undo step per user action (ADR-022)', () => {
  it('„Neuer Zustand …“ as a target adds the state and leads the rule there in one step (ADR-045)', () => {
    const store = createProgramEditorStore()
    const s = () => store.getState()
    s().setTargetToNewState('t1')
    expect(currentAutomaton(s()).states.map((st) => st.name)).toEqual(['Zustand 1', 'Zustand 2'])
    expect(currentAutomaton(s()).transitions.find((t) => t.id === 't1')?.to).toBe('s2')
    s().undo()
    expect(currentAutomaton(s()).states).toHaveLength(1)
    expect(currentAutomaton(s()).transitions).toEqual([
      { id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: [] },
    ])
  })

  it('moves an action within its rule, undoably', () => {
    const store = fromDocument({ automaton: threeActions(), layout: {} })
    const s = () => store.getState()
    s().moveAction('t1', 1, 0)
    expect(currentAutomaton(s()).transitions[0]?.actions).toEqual(['turnLeft', 'move', 'move'])
    s().undo()
    expect(currentAutomaton(s()).transitions[0]?.actions).toEqual(['move', 'turnLeft', 'move'])
  })

  it('an edit that changes nothing records no undo step', () => {
    const store = fromDocument({ automaton: threeActions(), layout: {} })
    store.getState().moveAction('t1', 1, 1)
    expect(programUndoAvailable(store.getState())).toBe(false)
    expect(store.getState().rejection).toBeUndefined()
  })

  it('refuses „Neuer Zustand …“ beyond the state limit and changes nothing', () => {
    const full: Automaton = {
      startStateId: 's1',
      states: Array.from({ length: LIMITS.statesMax }, (_, i) => ({
        id: `s${String(i + 1)}`,
        name: `Zustand ${String(i + 1)}`,
        selectedSensors: [],
      })),
      transitions: Array.from({ length: LIMITS.statesMax }, (_, i) => ({
        id: `t${String(i + 1)}`,
        from: `s${String(i + 1)}`,
        to: 'STOP',
        conditions: {},
        actions: [],
      })),
    }
    const store = fromDocument({ automaton: full, layout: {} })
    store.getState().setTargetToNewState('t1')
    expect(store.getState().rejection?.code).toBe('LIMIT_EXCEEDED')
    expect(currentAutomaton(store.getState())).toBe(full)
  })

  it('a move to the same spot or arranging an arranged diagram records nothing', () => {
    const store = createProgramEditorStore()
    const s = () => store.getState()
    s().arrange()
    const shown = layoutOf(currentProgram(s())).s1
    if (shown === undefined) throw new Error('no position')
    s().moveNode('s1', { x: shown.x + 0.3, y: shown.y - 0.4 })
    expect(programUndoAvailable(s())).toBe(false)
  })

  it('removing a state forgets its position and keeps the others', () => {
    const store = createProgramEditorStore()
    const s = () => store.getState()
    s().addState()
    s().moveNode('s1', { x: 10, y: 20 })
    s().moveNode('s2', { x: 600, y: 20 })
    s().removeState('s2')
    expect(currentProgram(s()).layout).toMatchObject({ s1: { x: 10, y: 20 } })
    expect(currentProgram(s()).layout).not.toHaveProperty('s2')
  })

  it('undo drops the selection of a state that no longer exists; redo keeps a valid one', () => {
    const store = createProgramEditorStore()
    const s = () => store.getState()
    s().addState()
    expect(s().selection).toEqual({ kind: 'state', id: 's2' })
    s().undo()
    expect(s().selection).toBeUndefined()
    s().redo()
    s().select({ kind: 'transition', id: 't1' })
    s().undo()
    expect(s().selection).toEqual({ kind: 'transition', id: 't1' })
  })
})

describe('rules of a state (PD-046, PD-033)', () => {
  it('refuses „Auf Bambus“ and „Bambus?“ together and changes nothing', () => {
    const store = createProgramEditorStore()
    const s = () => store.getState()
    s().toggleSensor('s1', 'onBlossom')
    const before = currentAutomaton(s())
    s().toggleSensor('s1', 'blossomKind')
    expect(s().rejection?.code).toBe('EXCLUSIVE_SENSORS')
    expect(currentAutomaton(s())).toBe(before)
  })

  it('„+ Regel“ gives a case an older file left open its own rule, which stops', () => {
    // Two cases of "Felsen vorne?", but only a rule for one of them.
    const automaton: Automaton = {
      startStateId: 's1',
      states: [{ id: 's1', name: 'Zustand 1', selectedSensors: ['rockFront'] }],
      transitions: [{ id: 't1', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] }],
    }
    const store = fromDocument({ automaton, layout: {} })
    store.getState().addTransition('s1')
    expect(currentAutomaton(store.getState()).transitions).toEqual([
      automaton.transitions[0],
      { id: 't2', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] },
    ])
    expect(store.getState().selection).toEqual({ kind: 'transition', id: 't2' })
  })

  it('names states by the number in their id, „Zustand 1“ without one', () => {
    expect(defaultStateName('s7')).toBe('Zustand 7')
    expect(defaultStateName('start')).toBe('Zustand 1')
  })
})

describe('„In Einzelschritte aufteilen“ (PD-011, ADR-101)', () => {
  it('is not offered where a level says so, and does nothing for a rule with one action', () => {
    const doc: ProgramDocument = { automaton: threeActions(), layout: {} }
    const refused = createProgramEditorStore({ ...programEditorStateFrom(doc), offerSplit: false })
    refused.getState().splitActions('t1')
    expect(currentProgram(refused.getState())).toBe(doc)

    const single = createProgramEditorStore()
    single.getState().setAction('t1', 'move')
    const before = currentProgram(single.getState())
    single.getState().splitActions('t1')
    single.getState().splitActions('t-missing')
    expect(currentProgram(single.getState())).toBe(before)
  })

  it('shortens a long state name in the helper states and places them next to a hand-made layout', () => {
    const long = 'Zum Felsen laufen und umdrehen'
    const store = fromDocument({
      automaton: threeActions(long),
      layout: { s1: { x: 0, y: 0 }, STOP: { x: 480, y: 0 } },
    })
    store.getState().splitActions('t1')
    const { automaton, layout } = currentProgram(store.getState())
    const short = `${long.slice(0, 23)}…`
    expect(automaton.states.map((st) => st.name)).toEqual([
      long,
      `${short} · Schritt 2`,
      `${short} · Schritt 3`,
    ])
    // The stored positions stay; the helper states get spots of their own.
    expect(layout.s1).toEqual({ x: 0, y: 0 })
    expect(layout.STOP).toEqual({ x: 480, y: 0 })
    expect(layout.s2).toBeDefined()
    expect(layout.s3).toBeDefined()
    expect(new Set(Object.values(layout).map((p) => `${String(p.x)}/${String(p.y)}`)).size).toBe(4)
  })
})

describe('acceptor table (PD-012)', () => {
  const context = (trap: 'required' | 'optional') => ({ alphabet: ['none', 'pink'] as const, trap })

  it('a new state already says „Nein“ at the end of the word only „Ohne Falle“', () => {
    const decided = createProgramEditorStore(initialProgramEditorState(context('optional')))
    decided.getState().addState()
    expect(currentAutomaton(decided.getState()).states.map((st) => st.accepting)).toEqual([false, false])
    const open = createProgramEditorStore(initialProgramEditorState(context('required')))
    open.getState().addState()
    expect(currentAutomaton(open.getState()).states.map((st) => st.accepting)).toEqual([undefined, undefined])
  })

  it('sets and clears the target of a table cell; „Neuer Zustand …“ is one undo step', () => {
    const store = createProgramEditorStore(initialProgramEditorState(context('required')))
    const s = () => store.getState()
    s().setSymbolTarget('s1', 'pink', 's1')
    expect(currentAutomaton(s()).transitions).toEqual([
      { id: 't1', from: 's1', to: 's1', conditions: { blossomKind: 'pink' }, actions: ['move'] },
    ])
    s().setSymbolTarget('s1', 'pink', undefined)
    expect(currentAutomaton(s()).transitions).toEqual([])
    s().setSymbolTargetToNewState('s1', 'none')
    expect(currentAutomaton(s()).states.map((st) => st.id)).toEqual(['s1', 's2'])
    expect(currentAutomaton(s()).transitions.map((t) => [t.conditions.blossomKind, t.to])).toEqual([
      ['none', 's2'],
    ])
    s().undo()
    expect(currentAutomaton(s()).states).toHaveLength(1)
    expect(currentAutomaton(s()).transitions).toEqual([])
  })

  it('a new rule of an acceptor reads the next open symbol and stays in its state', () => {
    const store = createProgramEditorStore(initialProgramEditorState(context('required')))
    const s = () => store.getState()
    s().addTransition('s1')
    expect(currentAutomaton(s()).transitions).toEqual([
      { id: 't1', from: 's1', to: 's1', conditions: { blossomKind: 'none' }, actions: ['move'] },
    ])
    s().setCondition('t1', 'blossomKind', 'pink')
    expect(currentAutomaton(s()).transitions[0]?.conditions).toEqual({ blossomKind: 'pink' })
  })

  it('„Fangzustand ergänzen“ does nothing without open cases and keeps a hand-made layout', () => {
    const store = createProgramEditorStore(initialProgramEditorState(context('optional')))
    const s = () => store.getState()
    s().moveNode('s1', { x: 40, y: 40 })
    s().addTrapState()
    const trap = currentAutomaton(s()).states[1]
    expect(trap?.name).toBe('Falle')
    expect(s().selection).toEqual({ kind: 'state', id: trap?.id })
    expect(currentProgram(s()).layout).toMatchObject({ s1: { x: 40, y: 40 } })
    expect(currentProgram(s()).layout[trap?.id ?? '']).toBeDefined()
    const complete = currentProgram(s())
    s().addTrapState()
    expect(currentProgram(s())).toBe(complete)
  })

  it('an acceptor without a context uses the alphabet „leer“ and „rosa“', () => {
    const store = fromDocument({ automaton: createAcceptor('s1', 'Zustand 1', true), layout: {} })
    const s = () => store.getState()
    s().setSymbolTarget('s1', 'pink', 's1')
    s().setSymbolTargetToNewState('s1', 'none')
    s().addTrapState()
    const rules = currentAutomaton(s()).transitions
    expect(rules.filter((t) => t.from === 's1').map((t) => t.conditions.blossomKind)).toEqual([
      'pink',
      'none',
    ])
    // The trap state closes both open cases of „Zustand 2“.
    expect(
      rules
        .filter((t) => t.from === 's2')
        .map((t) => t.conditions.blossomKind)
        .sort(),
    ).toEqual(['none', 'pink'])
  })
})

describe('„Muster schreiben“ (PD-081)', () => {
  const context = { alphabet: ['none', 'pink'], trap: 'optional', nondeterminism: 'nextStates' } as const

  it('a pattern edit commits the pattern with its position automaton as one undo step', () => {
    const store = createProgramEditorStore(programEditorStateFrom(patternProgram('', context), context))
    const s = () => store.getState()
    expect(currentAutomaton(s()).states.map((st) => st.id)).toEqual([PATTERN_START])
    expect(nfaVerdict(currentAutomaton(s()), [])).toBe('reject')
    s().setPattern('(B')
    expect(currentProgram(s()).pattern).toBe('(B')
    expect(currentAutomaton(s()).states).toHaveLength(1)
    s().setPattern('(BL)*')
    expect(currentAutomaton(s()).states.map((st) => st.name)).toEqual(['Anfang', '1', '2'])
    expect(nfaVerdict(currentAutomaton(s()), ['pink', 'none'])).toBe('accept')
    s().setPattern('(BL)*')
    s().undo()
    expect(currentProgram(s()).pattern).toBe('(B')
    s().redo()
    expect(currentProgram(s()).pattern).toBe('(BL)*')
  })

  it('a symbol outside the alphabet never runs, and a read-only pattern refuses edits', () => {
    const store = createProgramEditorStore(programEditorStateFrom(patternProgram('BW', context), context))
    expect(currentAutomaton(store.getState()).states).toHaveLength(1)
    const locked = createProgramEditorStore({
      ...programEditorStateFrom(patternProgram('B', context), context),
      readOnly: true,
    })
    locked.getState().setPattern('L')
    expect(locked.getState().rejection?.code).toBe('READ_ONLY_PROGRAM')
    expect(currentProgram(locked.getState()).pattern).toBe('B')
  })

  it('a new alphabet derives every version of the pattern again, so undo finds matching automata', () => {
    const store = createProgramEditorStore(programEditorStateFrom(patternProgram('', context), context))
    const s = () => store.getState()
    s().setPattern('BW')
    s().setPattern('W*')
    expect(currentAutomaton(s()).states).toHaveLength(1)
    s().setAcceptorContext({ ...context, alphabet: ['none', 'pink', 'white'] })
    expect(nfaVerdict(currentAutomaton(s()), ['white', 'white'])).toBe('accept')
    s().undo()
    expect(nfaVerdict(currentAutomaton(s()), ['pink', 'white'])).toBe('accept')
    s().setAcceptorContext(context)
    expect(currentAutomaton(s()).states).toHaveLength(1)
    // A program without a pattern keeps its versions as they are.
    const plain = createProgramEditorStore()
    const before = plain.getState().history
    plain.getState().setAcceptorContext(context)
    expect(plain.getState().history).toBe(before)
  })
})
