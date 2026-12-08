// Level sessions (PD-002, PD-004, PD-012, PD-034, PD-051, ADR-103, ADR-104): which runs count as
// tests, acceptor words, given programs, the learner's own word and the shown world.
import { describe, expect, it, vi } from 'vitest'
import { wordWorld } from '../core/acceptor'
import { wordRuns, type RunChoice } from '../core/run-entry'
import type { Automaton, Level, TestCase, World } from '../core/types'
import { createLevelLibrary } from './level-library'
import {
  createLevelSession,
  debuggerHidden,
  CUSTOM_WORD_ID,
  offeredSensors,
  runViewLocked,
  resultsCurrent,
  selectedTestCase,
  usesWhiteBlossoms,
  type LevelSession,
} from './level-session'
import { currentProgram } from './program-editor'
import { createProgressStore, statusOf } from './progress'

const world: World = {
  width: 5,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 1, direction: 'east' },
  rocks: [{ x: 4, y: 1 }],
  bonsais: [],
  blossoms: [],
}

const tc = (id: string, main = true): TestCase => ({
  id,
  name: id,
  role: main ? 'main' : 'additional',
  required: true,
  visibility: 'visible',
  world,
  successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: 3, y: 1 }] },
  maxSteps: 50,
})

/** Walks to the rock and stops. */
const walker: Automaton = {
  startStateId: 'S0',
  states: [{ id: 'S0', name: 'Laufen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 'S0', to: 'S0', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 'S0', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}

const base = (id: string, fields: Partial<Level>): Level => ({
  format: 'pandomat-level',
  schemaVersion: 1,
  id,
  revision: 1,
  metadata: { title: id, description: '', difficulty: 1 },
  testCases: [tc('main')],
  ...fields,
})

const readsPink = (id: string, from: string, to: string, symbol: 'none' | 'pink' | 'any') => ({
  id,
  from,
  to,
  conditions: { blossomKind: symbol },
  actions: ['move' as const],
})

/** „Enthält eine rosa Blüte“: two example words, „Mit Falle“ (every case needs a rule). */
const containsPink = base('contains-pink', {
  mode: 'acceptor',
  testCases: [],
  acceptor: {
    alphabet: ['none', 'pink'],
    stage: 'acceptingStates',
    words: [
      { id: 'w1', word: ['none', 'pink'], expected: 'accept' },
      { id: 'w2', word: ['none'], expected: 'reject' },
    ],
  },
})

/** Passes both words, but „Gefunden“ has no rule yet: a case is still open. */
const openCase: Automaton = {
  kind: 'acceptor',
  startStateId: 'a',
  states: [
    { id: 'a', name: 'Suchen', selectedSensors: ['blossomKind'], accepting: false },
    { id: 'b', name: 'Gefunden', selectedSensors: ['blossomKind'], accepting: true },
  ],
  transitions: [readsPink('r1', 'a', 'a', 'none'), readsPink('r2', 'a', 'b', 'pink')],
}

function setup(levels: Level[]) {
  const progress = createProgressStore(() => '2026-11-29T10:00:00.000Z')
  const library = createLevelLibrary({ progress, builtIn: levels })
  return { progress, library }
}

/** Steps the debugger until the run has ended. */
function runToEnd(session: LevelSession): void {
  const sim = () => session.simulation.getState()
  for (let i = 0; i < 100; i++) {
    const status = sim().run?.snapshot.status
    if (status !== undefined && status !== 'running' && status !== 'paused' && status !== 'ready') return
    sim().stepForward()
  }
  throw new Error('run did not end')
}

describe('test worlds of a level', () => {
  it('falls back to the main world, then the first one, and refuses a level without worlds', () => {
    const level = base('worlds', { testCases: [tc('extra', false), tc('main')] })
    expect(selectedTestCase(level, 'nope').id).toBe('main')
    expect(selectedTestCase(base('no-main', { testCases: [tc('a', false), tc('b', false)] }), 'x').id).toBe(
      'a',
    )
    expect(() => selectedTestCase(base('empty', { testCases: [] }), 'main')).toThrow('has no test worlds')
  })

  it('the learner’s own word is a world only in acceptor levels', () => {
    expect(selectedTestCase(containsPink, CUSTOM_WORD_ID, ['pink', 'pink']).world).toEqual(
      wordWorld(['pink', 'pink']),
    )
    expect(selectedTestCase(containsPink, CUSTOM_WORD_ID).id).toBe('w1')
    expect(selectedTestCase(base('mealy', {}), CUSTOM_WORD_ID, ['pink']).id).toBe('main')
  })

  it('offers „Bambus?“ once white blossoms are in play (PD-012)', () => {
    expect(usesWhiteBlossoms(containsPink)).toBe(false)
    const white = {
      ...containsPink,
      acceptor: { ...containsPink.acceptor!, alphabet: ['none', 'pink', 'white'] as const },
    }
    expect(usesWhiteBlossoms(white)).toBe(true)
    const whiteWorld = base('w', {
      testCases: [{ ...tc('main'), world: { ...world, blossoms: [{ x: 1, y: 1, kind: 'white' }] } }],
    })
    expect(usesWhiteBlossoms(whiteWorld)).toBe(true)
  })

  it('offers the sensors of the path that the level allows (PD-037, ADR-105)', () => {
    expect(offeredSensors(['rockFront', 'onBlossom'], ['onBlossom', 'bonsaiFront'])).toEqual(['onBlossom'])
    expect(offeredSensors(undefined, ['onBlossom'])).toEqual(['onBlossom'])
    expect(offeredSensors(['rockFront'], undefined)).toEqual(['rockFront'])
    expect(offeredSensors(undefined, undefined)).toBeUndefined()
  })

  it('has no session for an unknown level', () => {
    const { progress, library } = setup([])
    expect(() => createLevelSession('missing', library, progress)).toThrow('unknown level missing')
  })
})

describe('results of runs (PD-051, ADR-103)', () => {
  it('the end of a passing run completes a level with one world; results belong to the program and revision', () => {
    const single = base('single', {})
    const { progress, library } = setup([single])
    const session = createLevelSession(single.id, library, progress, {
      initialProgram: { automaton: walker, layout: {} },
    })
    runToEnd(session)
    expect(statusOf(progress.getState(), single.id, 1)).toBe('completed')
    session.session.getState().testAll()
    const results = session.session.getState().results
    expect(resultsCurrent(results, walker, single)).toBe(true)
    expect(resultsCurrent(results, walker, { ...single, revision: 2 })).toBe(false)
  })
})

describe('acceptor levels (PD-012)', () => {
  it('a finished run of an example word is checked against its verdict; then every word is checked', () => {
    const { progress, library } = setup([containsPink])
    const session = createLevelSession(containsPink.id, library, progress, {
      initialProgram: { automaton: openCase, layout: {} },
    })
    runToEnd(session)
    const results = session.session.getState().worldResults
    expect(results.w1?.result.outcome).toBe('pass')
    // The chosen word passed, so the other one was checked at once (PD-051).
    expect(results.w2?.result.outcome).toBe('pass')
    // But a case is open „Mit Falle“: the level is not completed yet.
    expect(statusOf(progress.getState(), containsPink.id, 1)).toBe('inProgress')

    session.program.getState().setSymbolTarget('b', 'none', 'b')
    session.program.getState().setSymbolTarget('b', 'pink', 'b')
    session.session.getState().testAll()
    expect(statusOf(progress.getState(), containsPink.id, 1)).toBe('completed')
  })

  it('with one example word, the end of its run completes the level only once no case is open', () => {
    const oneWord = {
      ...containsPink,
      id: 'one-word',
      acceptor: { ...containsPink.acceptor!, words: [containsPink.acceptor!.words[0]!] },
    }
    const { progress, library } = setup([oneWord])
    const session = createLevelSession(oneWord.id, library, progress, {
      initialProgram: { automaton: openCase, layout: {} },
    })
    runToEnd(session)
    expect(session.session.getState().worldResults.w1?.result.outcome).toBe('pass')
    expect(statusOf(progress.getState(), oneWord.id, 1)).toBe('inProgress')
    session.program.getState().setSymbolTarget('b', 'none', 'b')
    session.program.getState().setSymbolTarget('b', 'pink', 'b')
    runToEnd(session)
    expect(statusOf(progress.getState(), oneWord.id, 1)).toBe('completed')
  })

  it('the learner’s own word is only for trying out: its run is no result', () => {
    const { progress, library } = setup([containsPink])
    const session = createLevelSession(containsPink.id, library, progress, {
      initialProgram: { automaton: openCase, layout: {} },
    })
    session.session.getState().tryWord(['none', 'none', 'pink'])
    expect(session.session.getState().selectedTestCaseId).toBe(CUSTOM_WORD_ID)
    runToEnd(session)
    expect(session.simulation.getState().run?.snapshot.verdict).toBe('accept')
    expect(session.session.getState().worldResults).toEqual({})
  })

  it('a speed change after the end of a run does not record the run again', () => {
    const { progress, library } = setup([containsPink])
    const session = createLevelSession(containsPink.id, library, progress, {
      initialProgram: { automaton: openCase, layout: {} },
    })
    runToEnd(session)
    const recorded = session.session.getState().worldResults
    session.simulation.getState().setSpeed('fast')
    expect(session.session.getState().worldResults).toBe(recorded)
  })
})

describe('given programs (PD-034)', () => {
  const predict = base('predict', {
    task: {
      type: 'predict',
      program: walker,
      questions: [{ id: 'q1', kind: 'endCell', testCaseId: 'main' }],
    },
  })

  it('a run of the given program is no test of the learner’s work', () => {
    const { progress, library } = setup([predict])
    const session = createLevelSession(predict.id, library, progress)
    session.session.getState().revealRun()
    runToEnd(session)
    expect(session.simulation.getState().run?.snapshot.status).toBe('haltedNormally')
    expect(session.session.getState().worldResults).toEqual({})
  })

  it('„Alle Gärten testen“ exists only for levels in which the learner builds', () => {
    const { progress, library } = setup([predict])
    const session = createLevelSession(predict.id, library, progress)
    session.session.getState().testAll()
    expect(session.session.getState().results).toBeUndefined()
    expect(resultsCurrent(undefined, walker, predict)).toBe(false)
    expect(statusOf(progress.getState(), predict.id, 1)).toBe('notStarted')
  })

  it('saves an answer only when it changed', () => {
    const { progress, library } = setup([predict])
    const onAnswersChange = vi.fn()
    const session = createLevelSession(predict.id, library, progress, {
      initialAnswers: { q1: '3,1' },
      onAnswersChange,
    })
    session.session.getState().setAnswer('q1', '3,1')
    expect(onAnswersChange).not.toHaveBeenCalled()
    session.session.getState().setAnswer('q1', '2,1')
    expect(onAnswersChange).toHaveBeenCalledWith({ q1: '2,1' }, predict)
  })

  it('„Gehört das Wort dazu?“ has no program and so no run, and completes with the right verdicts', () => {
    const belongs = base('belongs', {
      mode: 'acceptor',
      testCases: [],
      acceptor: containsPink.acceptor!,
      task: {
        type: 'predict',
        questions: [
          { id: 'b1', kind: 'belongs', testCaseId: 'w1' },
          { id: 'b2', kind: 'belongs', testCaseId: 'w2' },
        ],
      },
    })
    const { progress, library } = setup([belongs])
    const session = createLevelSession(belongs.id, library, progress)
    const s = () => session.session.getState()
    // An unknown question changes nothing; the second question shows its own word.
    s().selectQuestion('missing')
    expect(s().questionId).toBe('b1')
    s().selectQuestion('b2')
    expect(s()).toMatchObject({ questionId: 'b2', selectedTestCaseId: 'w2' })
    s().setAnswer('b1', 'accept')
    s().setAnswer('b2', 'reject')
    s().checkAnswers()
    expect(session.simulation.getState().run).toBeUndefined()
    expect(statusOf(progress.getState(), belongs.id, 1)).toBe('completed')
  })

  it('a question about every world keeps the world that is shown', () => {
    const failing = base('failing', {
      testCases: [tc('main'), { ...tc('other', false), world: { ...world, rocks: [] } }],
      task: { type: 'predict', program: walker, questions: [{ id: 'f', kind: 'failingWorld' }] },
    })
    const { progress, library } = setup([failing])
    const session = createLevelSession(failing.id, library, progress)
    session.session.getState().selectTestCase('other')
    session.session.getState().selectQuestion('f')
    expect(session.session.getState()).toMatchObject({ questionId: 'f', selectedTestCaseId: 'other' })
  })

  it('„Gleich oder verschieden?“ shows the run of the acceptor that is chosen (ADR-099)', () => {
    const all: Automaton = { ...openCase, transitions: [readsPink('x', 'a', 'a', 'any')] }
    const onlyEmpty: Automaton = { ...openCase, transitions: [readsPink('x', 'a', 'a', 'none')] }
    const distinguish = base('distinguish', {
      mode: 'acceptor',
      testCases: [],
      acceptor: { alphabet: ['none', 'pink'], stage: 'classic', words: [] },
      task: { type: 'distinguish', programs: [all, onlyEmpty], names: ['Mia', 'Ben'] },
    })
    const { progress, library } = setup([distinguish])
    const session = createLevelSession(distinguish.id, library, progress)
    const sim = () => session.simulation.getState()
    expect(session.secondProgram).toBeDefined()
    session.session.getState().tryWord(['pink'])
    sim().stepForward()
    expect(sim().run?.config.automaton).toEqual(all)
    session.session.getState().showSide(0)
    expect(sim().run).toBeDefined()
    session.session.getState().showSide(1)
    expect(sim().run).toBeUndefined()
    sim().stepForward()
    expect(sim().run?.config.automaton).toEqual(onlyEmpty)
  })
})

describe('help without tips', () => {
  it('a level without tips reveals none, neither by „Tipp“ nor by „Ich komme gar nicht weiter“', () => {
    const plain = base('plain', {})
    const { progress, library } = setup([plain])
    const session = createLevelSession(plain.id, library, progress)
    const s = () => session.session.getState()
    s().revealHint()
    s().askHelp('hint')
    s().askHelp('stuck')
    expect(s()).toMatchObject({ hintsShown: 0, helpOpen: true, helpTopic: 'stuck', strongHelp: 1 })
  })

  it('confirms an info step of a guide once, however often it is confirmed (PD-013)', () => {
    const plain = base('plain', {})
    const { progress, library } = setup([plain])
    const session = createLevelSession(plain.id, library, progress)
    session.session.getState().confirmGuideStep(2)
    session.session.getState().confirmGuideStep(2)
    session.session.getState().confirmGuideStep(0)
    expect(session.session.getState().guideConfirmed).toEqual([2, 0])
  })
})

describe('„Lauf finden“ (PD-079)', () => {
  /** „Das vorletzte Zeichen ist Bambus“: A guesses with Bambus. */
  const secondLast: Automaton = {
    kind: 'acceptor',
    startStateId: 'A',
    states: ['A', 'B', 'C'].map((id) => ({
      id,
      name: id,
      selectedSensors: ['blossomKind'],
      accepting: id === 'C',
    })),
    transitions: [
      readsPink('aL', 'A', 'A', 'none'),
      readsPink('aB', 'A', 'A', 'pink'),
      readsPink('aBb', 'A', 'B', 'pink'),
      readsPink('bL', 'B', 'C', 'none'),
      readsPink('bB', 'B', 'C', 'pink'),
    ],
  }
  const findRun = base('find-run', {
    mode: 'acceptor',
    testCases: [],
    acceptor: {
      alphabet: ['none', 'pink'],
      stage: 'classic',
      nondeterminism: 'nextStates',
      runView: 'choose',
      words: [
        { id: 'w1', word: ['pink', 'none'], expected: 'accept' },
        { id: 'w2', word: ['pink', 'pink', 'none'], expected: 'accept' },
      ],
    },
    task: { type: 'findRun', program: secondLast },
  })

  it('PD-097 a run to Ja written into the table finds the word; the debugger counts for nothing', () => {
    const saved: Record<string, string>[] = []
    const { progress, library } = setup([findRun])
    const session = createLevelSession(findRun.id, library, progress, {
      onAnswersChange: (answers) => saved.push({ ...answers }),
    })
    const s = () => session.session.getState()
    expect(debuggerHidden(findRun, s())).toBe(true)
    // A run to Ja in the debugger is no longer a result.
    const sim = () => session.simulation.getState()
    sim().choose('aBb')
    sim().stepForward()
    expect(statusOf(progress.getState(), findRun.id, 1)).not.toBe('completed')
    // A step the automaton cannot take is named and not written.
    expect(s().chooseRunStep({ kind: 'read', to: 'C' })).toEqual({
      kind: 'wrongTarget',
      state: 'A',
      symbol: 'pink',
      to: 'C',
    })
    expect(s().answers).toEqual({})
    // w1 „Bambus, Lücke“: A → B → C.
    expect(s().chooseRunStep({ kind: 'read', to: 'B' })).toBeUndefined()
    expect(s().chooseRunStep({ kind: 'read', to: 'C' })).toBeUndefined()
    expect(s().answers).toEqual({ 'run-w1-1': 'A,B,C' })
    expect(saved.at(-1)).toEqual({ 'run-w1-1': 'A,B,C' })
    // A finished row takes no more steps.
    expect(s().chooseRunStep({ kind: 'over' })).toBeUndefined()
    expect(s().answers).toEqual({ 'run-w1-1': 'A,B,C' })
    expect(statusOf(progress.getState(), findRun.id, 1)).not.toBe('completed')
    // w2 „Bambus, Bambus, Lücke“: a way to Nein first, then one step back to the other rule.
    s().selectTestCase('w2')
    s().chooseRunStep({ kind: 'read', to: 'A' })
    s().chooseRunStep({ kind: 'read', to: 'A' })
    s().chooseRunStep({ kind: 'read', to: 'A' })
    expect(s().answers['run-w2-1']).toBe('A,A,A,A')
    s().runStepBack()
    s().runStepBack()
    expect(s().answers['run-w2-1']).toBe('A,A')
    s().chooseRunStep({ kind: 'read', to: 'B' })
    s().chooseRunStep({ kind: 'read', to: 'C' })
    expect(statusOf(progress.getState(), findRun.id, 1)).toBe('completed')
    expect(debuggerHidden(findRun, s())).toBe(false)
  })

  it('PD-097 „Finde alle Läufe“ is done once every run of every word is a row, also to Nein', () => {
    const findAll: Level = {
      ...findRun,
      id: 'find-all',
      acceptor: {
        ...findRun.acceptor!,
        words: [{ id: 'w2', word: ['pink', 'pink', 'none'], expected: 'accept' }],
      },
      task: { type: 'findRun', program: secondLast, all: true },
    }
    const { progress, library } = setup([findAll])
    const session = createLevelSession(findAll.id, library, progress)
    const s = () => session.session.getState()
    const write = (...choices: RunChoice[]) => {
      for (const c of choices) expect(s().chooseRunStep(c)).toBeUndefined()
    }
    const to = (state: string): RunChoice => ({ kind: 'read', to: state })
    // Three runs: A A A A (Nein), A A B C (Ja) and A B C, which is over at the Lücke.
    write(to('B'), to('C'))
    expect(s().chooseRunStep({ kind: 'read', to: 'C' })).toEqual({
      kind: 'noRule',
      state: 'C',
      symbol: 'none',
    })
    write({ kind: 'over' })
    s().nextRun()
    write(to('A'), to('B'), to('C'))
    // The same run again does not count; a step back opens the row again.
    s().nextRun()
    write(to('A'), to('B'), to('C'))
    expect(wordRuns(findAll, 'w2', s().answers).lastProblem).toEqual({ kind: 'again', row: 2 })
    s().nextRun()
    expect(s().answers['run-w2-4']).toBeUndefined()
    s().runStepBack()
    s().runStepBack()
    write(to('A'), to('A'))
    expect(statusOf(progress.getState(), findAll.id, 1)).toBe('completed')
    expect(s().answers).toEqual({ 'run-w2-1': 'A,B,C,!', 'run-w2-2': 'A,A,B,C', 'run-w2-3': 'A,A,A,A' })
  })

  it('„Was passiert?“ hides the debugger until „Prüfen“, unless the level lets the learner try the runs', () => {
    const predict: Level = {
      ...findRun,
      id: 'predict-runs',
      task: {
        type: 'predict',
        program: secondLast,
        questions: [{ id: 'q', kind: 'verdict', testCaseId: 'w1' }],
      },
    }
    const answering = { questionId: 'q', revealed: false, answersChecked: false }
    const checked = { ...answering, answersChecked: true }
    expect(debuggerHidden(predict, answering)).toBe(true)
    expect(debuggerHidden(predict, checked)).toBe(false)
    expect(runViewLocked(predict, answering)).toBe(false)
    // „Gibt es einen Lauf zum Ja?“ (1.2): trying the runs is how to answer – in the start view only.
    const trying = { ...predict, acceptor: { ...predict.acceptor!, tryRuns: true } }
    expect(debuggerHidden(trying, answering)).toBe(false)
    expect(runViewLocked(trying, answering)).toBe(true)
    expect(runViewLocked(trying, checked)).toBe(false)
    expect(runViewLocked(trying, { ...answering, revealed: true })).toBe(false)
  })
})

describe('„Zustandstabelle“ (PD-083)', () => {
  const secondLast: Automaton = {
    kind: 'acceptor',
    startStateId: 'A',
    states: ['A', 'B', 'C'].map((id) => ({
      id,
      name: id,
      selectedSensors: ['blossomKind'],
      accepting: id === 'C',
    })),
    transitions: [
      ['aL', 'A', 'A', 'none'],
      ['aB', 'A', 'A', 'pink'],
      ['aBb', 'A', 'B', 'pink'],
      ['bL', 'B', 'C', 'none'],
      ['bB', 'B', 'C', 'pink'],
    ].map(([id, from, to, symbol]) => ({
      id: id ?? '',
      from: from ?? '',
      to: to ?? '',
      conditions: { blossomKind: symbol as 'none' | 'pink' },
      actions: ['move' as const],
    })),
  }
  const table = base('state-table', {
    mode: 'acceptor',
    testCases: [],
    acceptor: { alphabet: ['none', 'pink'], stage: 'classic', nondeterminism: 'nextStates', words: [] },
    task: { type: 'stateTable', program: secondLast },
  })
  const fill = (session: LevelSession, answers: Record<string, string>) => {
    for (const [id, answer] of Object.entries(answers)) session.session.getState().setAnswer(id, answer)
  }
  const rows = {
    'r0-none': 'A',
    'r0-pink': 'A,B',
    'r0-end': 'reject',
    // Rows in the order of the columns, bamboo first (PD-095): A, A+B, A+B+C, A+C.
    'r1-none': 'A,C',
    'r1-pink': 'A,B,C',
    'r1-end': 'reject',
    'r2-none': 'A,C',
    'r2-pink': 'A,B,C',
    'r2-end': 'accept',
    'r3-none': 'A',
    'r3-pink': 'A,B',
    'r3-end': 'accept',
  }

  it('shows the own word and the given program; „Prüfen“ completes the level once the table is full', () => {
    const { progress, library } = setup([table])
    const session = createLevelSession(table.id, library, progress)
    const state = () => session.session.getState()
    expect(state().selectedTestCaseId).toBe(CUSTOM_WORD_ID)
    expect(state().customWord).toEqual([])
    expect(currentProgram(session.program.getState()).automaton).toEqual(secondLast)
    // Answers alone check nothing.
    fill(session, { 'r0-none': 'A', 'r0-pink': 'A,B' })
    expect(state().tableChecked).toEqual({})
    state().checkTable()
    expect(state().tableChecked).toEqual({ 'r0-none': 'A', 'r0-pink': 'A,B' })
    expect(statusOf(progress.getState(), table.id, 1)).toBe('inProgress')
    fill(session, rows)
    state().checkTable()
    expect(statusOf(progress.getState(), table.id, 1)).toBe('completed')
  })

  it('a saved table counts as checked when the level is opened again', () => {
    const { progress, library } = setup([table])
    const session = createLevelSession(table.id, library, progress, { initialAnswers: { 'r0-none': 'A' } })
    expect(session.session.getState().tableChecked).toEqual({ 'r0-none': 'A' })
  })

  it('checking does nothing in another kind of level', () => {
    const other = base('build', {})
    const { progress, library } = setup([table, other])
    const session = createLevelSession(other.id, library, progress)
    session.session.getState().checkTable()
    expect(session.session.getState().tableChecked).toEqual({})
  })
})

describe('„Mitlaufen“ (PD-085)', () => {
  const secondLast: Automaton = {
    kind: 'acceptor',
    startStateId: 'A',
    states: ['A', 'B', 'C'].map((id) => ({
      id,
      name: id,
      selectedSensors: ['blossomKind'],
      accepting: id === 'C',
    })),
    transitions: [
      ['aL', 'A', 'A', 'none'],
      ['aB', 'A', 'A', 'pink'],
      ['aBb', 'A', 'B', 'pink'],
      ['bL', 'B', 'C', 'none'],
      ['bB', 'B', 'C', 'pink'],
    ].map(([id, from, to, symbol]) => ({
      id: id ?? '',
      from: from ?? '',
      to: to ?? '',
      conditions: { blossomKind: symbol as 'none' | 'pink' },
      actions: ['move' as const],
    })),
  }
  const follow = base('follow-run', {
    mode: 'acceptor',
    testCases: [],
    acceptor: {
      alphabet: ['none', 'pink'],
      stage: 'classic',
      nondeterminism: 'nextStates',
      words: [
        { id: 'w1', word: ['pink', 'none'], expected: 'accept' },
        { id: 'w2', word: ['none'], expected: 'reject' },
      ],
    },
    task: { type: 'followRun', program: secondLast },
  })

  it('checks column by column; the debugger stands at the last right column; every word completes it', () => {
    const { progress, library } = setup([follow])
    const session = createLevelSession(follow.id, library, progress)
    const state = () => session.session.getState()
    const sim = () => session.simulation.getState()
    expect(state().selectedTestCaseId).toBe('w1')
    expect(currentProgram(session.program.getState()).automaton).toEqual(secondLast)
    // Until every word is done the debugger stays hidden: it would show the next column.
    expect(debuggerHidden(follow, state())).toBe(true)
    // A tap in the graph or the table ticks the state in the open column.
    state().toggleFollowState('A')
    expect(state().answers).toEqual({ 'f-w1-1': 'A' })
    state().checkFollow()
    expect(sim().run?.snapshot.step).toBe(0)
    state().toggleFollowState('B')
    expect(state().answers['f-w1-1']).toBe('A,B')
    state().showFollowHint()
    expect(state().followHint).toBe(true)
    state().checkFollow()
    // Right: the hint is used up and the debugger shows the run after the first symbol.
    expect(state().followHint).toBe(false)
    expect(sim().run?.snapshot.step).toBe(1)
    expect(sim().run?.snapshot.stateIds).toEqual(['A', 'B'])
    for (const id of ['A', 'C']) state().toggleFollowState(id)
    state().checkFollow()
    expect(sim().run?.snapshot.step).toBe(2)
    // The end is answered with Ja or Nein, never by a tap on a state.
    state().toggleFollowState('A')
    expect(state().answers['f-w1-end']).toBeUndefined()
    state().setAnswer('f-w1-end', 'accept')
    state().checkFollow()
    expect(statusOf(progress.getState(), follow.id, 1)).toBe('inProgress')
    state().selectTestCase('w2')
    expect(sim().run?.snapshot.step).toBe(0)
    state().toggleFollowState('A')
    state().checkFollow()
    state().setAnswer('f-w2-end', 'reject')
    state().checkFollow()
    expect(statusOf(progress.getState(), follow.id, 1)).toBe('completed')
    expect(debuggerHidden(follow, state())).toBe(false)
  })

  it('opens on the first word not done, with saved answers counting as checked', () => {
    const { progress, library } = setup([follow])
    const saved = { 'f-w1-1': 'A,B', 'f-w1-2': 'A,C', 'f-w1-end': 'accept' }
    const session = createLevelSession(follow.id, library, progress, { initialAnswers: saved })
    expect(session.session.getState().selectedTestCaseId).toBe('w2')
    expect(session.session.getState().followChecked).toEqual(saved)
  })

  it('a tap does nothing on another kind of level', () => {
    const other = base('build', {})
    const { progress, library } = setup([follow, other])
    const session = createLevelSession(other.id, library, progress)
    session.session.getState().toggleFollowState('A')
    expect(session.session.getState().answers).toEqual({})
    expect(session.session.getState().followChecked).toEqual({})
  })
})

describe('„Muster schreiben“ (PD-081)', () => {
  // „Endet mit Lücke, Bambus“; the listed words alone would also pass „B | LB | BLB“.
  const write = base('write-pattern', {
    mode: 'acceptor',
    testCases: [],
    acceptor: {
      alphabet: ['none', 'pink'],
      stage: 'classic',
      nondeterminism: 'nextStates',
      writePattern: '(B|L)*LB',
      words: [
        { id: 'w1', word: ['none', 'pink'], expected: 'accept' },
        { id: 'w2', word: ['pink', 'none', 'pink'], expected: 'accept' },
        { id: 'w3', word: ['pink'], expected: 'reject' },
        { id: 'w4', word: [], expected: 'reject' },
      ],
    },
  })

  it('starts with an empty pattern, and an unfinished pattern neither runs nor is tested', () => {
    const { progress, library } = setup([write])
    const session = createLevelSession(write.id, library, progress)
    expect(currentProgram(session.program.getState()).pattern).toBe('')
    session.program.getState().setPattern('(B|L')
    session.session.getState().testSelected()
    expect(session.simulation.getState().run).toBeUndefined()
    expect(session.simulation.getState().startErrors.map((d) => d.code)).toEqual(['PATTERN_INCOMPLETE'])
    session.session.getState().testAll()
    expect(session.session.getState().testErrors.map((d) => [d.code, d.params.reason])).toEqual([
      ['PATTERN_INCOMPLETE', 'unclosed'],
    ])
  })

  it('a pattern that only lists the words passes them but not the level; the right one does', () => {
    const { progress, library } = setup([write])
    const session = createLevelSession(write.id, library, progress)
    session.program.getState().setPattern('LB|BLB')
    session.session.getState().testAll()
    const results = session.session.getState().results
    expect(results?.check.results.every((r) => r.outcome === 'pass')).toBe(true)
    expect(results?.check.completed).toBe(false)
    expect(results?.check.openItems?.map((d) => [d.code, d.params.word, d.params.fits])).toEqual([
      ['PATTERN_LANGUAGE_DIFFERS', 'LLB', false],
    ])
    expect(statusOf(progress.getState(), write.id, 1)).not.toBe('completed')
    session.program.getState().setPattern('(L|B)*LB')
    session.session.getState().testAll()
    expect(statusOf(progress.getState(), write.id, 1)).toBe('completed')
  })

  it('a saved pattern comes back; a saved program without a pattern does not', () => {
    const { progress, library } = setup([write])
    const saved = createLevelSession(write.id, library, progress, {
      initialProgram: { automaton: walker, layout: {}, pattern: 'B*' },
    })
    expect(currentProgram(saved.program.getState()).pattern).toBe('B*')
    const older = createLevelSession(write.id, library, progress, {
      initialProgram: { automaton: walker, layout: {} },
    })
    expect(currentProgram(older.program.getState()).pattern).toBe('')
  })
})
