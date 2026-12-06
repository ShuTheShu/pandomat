// Acceptors on generated beds (PD-012, concept §2.2, §3.3, §3.4).
import { describe, expect, it } from 'vitest'
import { prng } from '../../tests/support/prng'
import { runToCompletion } from './headless'
import { createRun, stepBack, stepForward } from './run'
import { checkWord, languageSample, openCasesOf } from './level-checker'
import {
  ACCEPTOR_STAGES,
  type AcceptorStage,
  type Automaton,
  type Transition,
  type Word,
  type WordSymbol,
} from '../core/types'
import {
  acceptorRules,
  endVerdict,
  isEndOfWord,
  normalizeAlphabet,
  readWord,
  wordKey,
  wordsUpTo,
  wordWorld,
} from '../core/acceptor'
import { codesOf } from '../core/diagnostics'
import { validateAutomaton } from '../core/automaton'
import { addTrapState, missingCases, setSymbolTarget } from '../core/automaton-commands'
import { LIMITS } from '../core/limits'

const rule = (id: string, from: string, to: string, symbol: WordSymbol | 'any'): Transition => ({
  id,
  from,
  to,
  conditions: { blossomKind: symbol },
  actions: ['move'],
})

/** Even number of blossoms (L37): "gerade" is the Ja-Zustand. */
const even: Automaton = {
  kind: 'acceptor',
  startStateId: 'g',
  states: [
    { id: 'g', name: 'gerade', selectedSensors: ['blossomKind'], accepting: true },
    { id: 'u', name: 'ungerade', selectedSensors: ['blossomKind'], accepting: false },
  ],
  transitions: [
    rule('g1', 'g', 'u', 'pink'),
    rule('g0', 'g', 'g', 'none'),
    rule('u1', 'u', 'g', 'pink'),
    rule('u0', 'u', 'u', 'none'),
  ],
}

/** Only blossoms (L39) with the silent "no" for empty cells. */
const onlyBlossoms: Automaton = {
  kind: 'acceptor',
  startStateId: 'a',
  states: [{ id: 'a', name: 'nur Blüten', selectedSensors: ['blossomKind'], accepting: true }],
  transitions: [rule('a1', 'a', 'a', 'pink')],
}

const binary = (stage: AcceptorStage) => ({ alphabet: ['none', 'pink'] as WordSymbol[], stage })
/** Short notation of the concept: B = pink blossom, W = white blossom, . = empty cell. */
const SHORT: Readonly<Record<string, WordSymbol>> = { B: 'pink', W: 'white', '.': 'none' }
const blossoms = (word: string): Word => Array.from(word, (c) => SHORT[c] ?? 'none')

describe('beds', () => {
  it('builds the bed of a word: word, end-of-word cell, rock (concept §2.2)', () => {
    const world = wordWorld(blossoms('B.W'))
    expect(world).toMatchObject({ width: 5, height: 3, panda: { x: 0, y: 1, direction: 'east' } })
    expect(world.rocks).toEqual([{ x: 4, y: 1 }])
    expect(world.blossoms).toEqual([
      { x: 0, y: 1 },
      { x: 2, y: 1, kind: 'white' },
    ])
    expect(readWord(world)).toEqual(['pink', 'none', 'white'])
  })

  it('represents the empty word with the panda already at the end', () => {
    const world = wordWorld([])
    expect(world.width).toBe(3)
    expect(isEndOfWord(world)).toBe(true)
    expect(readWord(world)).toEqual([])
  })

  it('allows words up to wordLengthMax, wider than stored worlds', () => {
    const world = wordWorld(Array<WordSymbol>(LIMITS.wordLengthMax).fill('pink'))
    expect(world.width).toBe(LIMITS.wordLengthMax + 2)
    expect(LIMITS.wordLengthMax + 2).toBeGreaterThan(LIMITS.worldMaxSize)
  })

  it('lists all words up to a length, shortest first', () => {
    expect(wordsUpTo(['none', 'pink'], 2).map(wordKey)).toEqual([
      '',
      'none',
      'pink',
      'none,none',
      'none,pink',
      'pink,none',
      'pink,pink',
    ])
    expect(wordsUpTo(['none', 'pink'], 5)).toHaveLength(63)
    expect(wordsUpTo(['none', 'pink', 'white'], 3)).toHaveLength(40)
    expect(normalizeAlphabet(['white', 'none', 'white'])).toEqual(['none', 'white'])
  })
})

describe('help stages (concept §3.4)', () => {
  it('removes one piece of scaffolding per stage', () => {
    expect(ACCEPTOR_STAGES.map((s) => acceptorRules(s))).toEqual([
      {
        showReadMove: true,
        sensorRules: true,
        endOfWord: 'decide',
        missingRule: 'error',
        completeToFinish: true,
      },
      {
        showReadMove: false,
        sensorRules: false,
        endOfWord: 'decide',
        missingRule: 'error',
        completeToFinish: true,
      },
      {
        showReadMove: false,
        sensorRules: false,
        endOfWord: 'defaultReject',
        missingRule: 'error',
        completeToFinish: true,
      },
      {
        showReadMove: false,
        sensorRules: false,
        endOfWord: 'defaultReject',
        missingRule: 'reject',
        completeToFinish: false,
      },
    ])
  })

  it('an undecided end of word is open in stages 1-2 and "no" from stage 3', () => {
    const open = { id: 's', name: 's', selectedSensors: ['blossomKind' as const] }
    expect(endVerdict(open, acceptorRules('explicit'))).toBeUndefined()
    expect(endVerdict(open, acceptorRules('acceptingStates'))).toBe('reject')
    expect(endVerdict({ ...open, accepting: true }, acceptorRules('explicit'))).toBe('accept')
    expect(endVerdict({ ...open, accepting: false }, acceptorRules('classic'))).toBe('reject')
  })
})

describe('validation of acceptors', () => {
  it('accepts a complete acceptor without warnings', () => {
    expect(validateAutomaton(even, binary('explicit'))).toEqual({ errors: [], warnings: [] })
  })

  it('reports forbidden sensors, actions, STOP and Ja-Zustände in Mealy automata', () => {
    const bad: Automaton = {
      ...even,
      states: [{ ...even.states[0]!, selectedSensors: ['onBlossom'] }, even.states[1]!],
      transitions: [{ ...rule('x', 'u', 'STOP', 'pink'), actions: ['turnLeft'] }],
    }
    expect(codesOf(validateAutomaton(bad).errors)).toEqual([
      'ACCEPTOR_ACTION_NOT_ALLOWED',
      'ACCEPTOR_SENSOR_NOT_ALLOWED',
      'ACCEPTOR_STOP_NOT_ALLOWED',
    ])
    const mealy: Automaton = {
      startStateId: 's',
      states: [{ id: 's', name: 's', selectedSensors: [], accepting: true }],
      transitions: [],
    }
    expect(codesOf(validateAutomaton(mealy).errors)).toEqual(['ACCEPTING_ON_MEALY'])
  })

  it('reports open cases depending on the stage', () => {
    const open: Automaton = {
      ...onlyBlossoms,
      states: [{ id: 'a', name: 'a', selectedSensors: ['blossomKind'] }],
    }
    const codes = (stage: AcceptorStage) => codesOf(validateAutomaton(open, binary(stage)).warnings)
    expect(codes('explicit')).toEqual(['ACCEPTOR_INCOMPLETE', 'END_OF_WORD_UNDECIDED', 'NO_ACCEPTING_STATE'])
    expect(codes('acceptingStates')).toEqual(['ACCEPTOR_INCOMPLETE', 'NO_ACCEPTING_STATE'])
    expect(codes('classic')).toEqual(['NO_ACCEPTING_STATE'])
    expect(openCasesOf(open, binary('readsForward')).map((d) => d.code)).toEqual([
      'ACCEPTOR_INCOMPLETE',
      'END_OF_WORD_UNDECIDED',
    ])
    expect(openCasesOf(open, binary('classic'))).toEqual([])
  })

  it('warns about rules for symbols outside the alphabet', () => {
    const extra: Automaton = { ...even, transitions: [...even.transitions, rule('w', 'g', 'g', 'white')] }
    expect(codesOf(validateAutomaton(extra, binary('explicit')).warnings)).toEqual(['SYMBOL_NOT_IN_ALPHABET'])
  })
})

describe('acceptor runs (concept §3.3)', () => {
  it('reads every symbol in one step and answers at the end of the word', () => {
    const run = runToCompletion(even, wordWorld(blossoms('B.B')), 41, binary('explicit'))
    expect(run).toMatchObject({
      status: 'haltedNormally',
      steps: 3,
      stateId: 'g',
      verdict: 'accept',
      haltReason: 'endOfWord',
    })
    const odd = runToCompletion(even, wordWorld(blossoms('B..')), 41, binary('explicit'))
    expect(odd).toMatchObject({ steps: 3, verdict: 'reject' })
  })

  it('answers the empty word without a step', () => {
    expect(runToCompletion(even, wordWorld([]), 41, binary('explicit'))).toMatchObject({
      steps: 0,
      verdict: 'accept',
    })
  })

  it('stops with an error when the end of the word is undecided (stages 1-2)', () => {
    const open: Automaton = {
      ...even,
      states: [even.states[0]!, { id: 'u', name: 'u', selectedSensors: ['blossomKind'] }],
    }
    const run = runToCompletion(open, wordWorld(blossoms('B')), 41, binary('readsForward'))
    expect(run.status).toBe('error')
    if (run.status === 'error') expect(run.diagnostic.code).toBe('UNDECIDED_AT_END_OF_WORD')
    expect(runToCompletion(open, wordWorld(blossoms('B')), 41, binary('acceptingStates'))).toMatchObject({
      verdict: 'reject',
    })
  })

  it('treats a missing rule as an error until stage 3 and as a silent "no" in stage 4', () => {
    const world = wordWorld(blossoms('B.B'))
    const strict = runToCompletion(onlyBlossoms, world, 41, binary('acceptingStates'))
    expect(strict.status).toBe('error')
    if (strict.status === 'error') expect(strict.diagnostic.code).toBe('NO_MATCHING_TRANSITION')
    expect(runToCompletion(onlyBlossoms, world, 41, binary('classic'))).toMatchObject({
      status: 'haltedNormally',
      steps: 1,
      verdict: 'reject',
      haltReason: 'noRule',
    })
  })

  it('checks example words against the expected verdict', () => {
    const context = binary('acceptingStates')
    expect(checkWord(even, { id: 'w', word: blossoms('BB'), expected: 'accept' }, context)).toMatchObject({
      outcome: 'pass',
      verdict: 'accept',
      expectedVerdict: 'accept',
      steps: 2,
    })
    expect(checkWord(even, { id: 'w', word: blossoms('B'), expected: 'accept' }, context).outcome).toBe(
      'fail',
    )
    const sample = languageSample(even, context, 2)
    expect(sample.filter((s) => s.verdict === 'accept').map((s) => wordKey(s.word))).toEqual([
      '',
      'none',
      'none,none',
      'pink,pink',
    ])
  })
})

describe('editing acceptors', () => {
  it('sets the target of one symbol and splits an "egal" rule', () => {
    const a: Automaton = { ...onlyBlossoms, transitions: [rule('a', 'a', 'a', 'any')] }
    const edit = setSymbolTarget(a, 'a', 'none', undefined, ['none', 'pink'], ['n1', 'n2', 'n3'])
    if (!edit.ok) throw new Error('edit failed')
    expect(edit.automaton.transitions).toEqual([rule('n2', 'a', 'a', 'pink')])
    const back = setSymbolTarget(edit.automaton, 'a', 'none', 'a', ['none', 'pink'], ['n4'])
    if (!back.ok) throw new Error('edit failed')
    expect(back.automaton.transitions.map((t) => [t.id, t.conditions.blossomKind])).toEqual([
      ['n2', 'pink'],
      ['n4', 'none'],
    ])
  })

  it('property: "Fangzustand ergänzen" keeps the language of the silent "no" (stage 4 = stage 3)', () => {
    const alphabet: WordSymbol[] = ['none', 'pink', 'white']
    const words = wordsUpTo(alphabet, 4)
    for (let seed = 1; seed <= 40; seed++) {
      const r = prng(seed)
      const ids = ['q0', 'q1', 'q2'].slice(0, 1 + r.int(3))
      const transitions = ids.flatMap((from) =>
        alphabet
          .filter(() => r.next() < 0.6)
          .map((symbol) => rule(`${from}-${symbol}`, from, r.pick(ids), symbol)),
      )
      const partial: Automaton = {
        kind: 'acceptor',
        startStateId: 'q0',
        states: ids.map((id) => ({ id, name: id, selectedSensors: ['blossomKind'], accepting: r.bool() })),
        transitions,
      }
      const missing = missingCases(partial, alphabet).length
      const trapped = addTrapState(partial, alphabet, {
        stateId: 'trap',
        stateName: 'Falle',
        transitionIds: Array.from({ length: missing + 1 }, (_, i) => `trap-${String(i)}`),
      })
      if (!trapped.ok) throw new Error('trap failed')
      expect(missingCases(trapped.automaton, alphabet)).toEqual([])
      for (const word of words) {
        const silent = runToCompletion(partial, wordWorld(word), 41, { alphabet, stage: 'classic' })
        const complete = runToCompletion(trapped.automaton, wordWorld(word), 41, {
          alphabet,
          stage: 'acceptingStates',
        })
        expect(
          complete.status === 'haltedNormally' && complete.verdict,
          `seed ${seed} ${wordKey(word)}`,
        ).toBe(silent.status === 'haltedNormally' && silent.verdict)
      }
    }
  })
})

describe('interactive acceptor run (debugger)', () => {
  const start = (word: Word, automaton: Automaton = even, stage: AcceptorStage = 'explicit') => {
    const created = createRun({
      automaton,
      initialWorld: wordWorld(word),
      maxSteps: 41,
      acceptor: binary(stage),
    })
    if (!created.ok) throw new Error(JSON.stringify(created.errors))
    return created.run
  }

  it('answers right after the last symbol and steps back exactly', () => {
    let run = start(blossoms('BB'))
    run = stepForward(run)
    expect(run.snapshot).toMatchObject({ step: 1, status: 'paused', stateId: 'u' })
    run = stepForward(run)
    expect(run.snapshot).toMatchObject({ step: 2, status: 'haltedNormally', stateId: 'g', verdict: 'accept' })
    expect(stepForward(run)).toBe(run)
    const back = stepBack(run)
    expect(back.snapshot).toMatchObject({ step: 1, status: 'paused', stateId: 'u' })
    expect(back.snapshot.world.panda.x).toBe(1)
  })

  it('ends the empty word without a step and the silent "no" without moving', () => {
    expect(stepForward(start([])).snapshot).toMatchObject({
      step: 0,
      status: 'haltedNormally',
      verdict: 'accept',
    })
    const silent = stepForward(start(blossoms('.'), onlyBlossoms, 'classic'))
    expect(silent.snapshot).toMatchObject({
      step: 0,
      status: 'haltedNormally',
      verdict: 'reject',
      haltReason: 'noRule',
    })
  })

  it('accepts beds wider than stored worlds only for acceptors', () => {
    const wide = wordWorld(Array<WordSymbol>(30).fill('none'))
    expect(
      createRun({ automaton: even, initialWorld: wide, maxSteps: 41, acceptor: binary('explicit') }).ok,
    ).toBe(true)
    const mealy: Automaton = {
      startStateId: 's',
      states: [{ id: 's', name: 's', selectedSensors: [] }],
      transitions: [],
    }
    expect(createRun({ automaton: mealy, initialWorld: wide, maxSteps: 41 }).ok).toBe(false)
  })
})
