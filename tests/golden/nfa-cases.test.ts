// fixtures/golden/nfa-cases.json: nondeterministic acceptors (PD-079, game-semantics §5b) – validation
// per level rule, all runs as sets, the runs and the run to Ja, chosen runs and equivalence. The
// stored `stage` is read with `trapOfStage` (ADR-133). tools/validate_bundle.py checks the same cases
// with its own implementation.
import { describe, expect, it } from 'vitest'
import { trapOfStage, wordWorld, type AcceptorContext } from '../../src/core/acceptor'
import { acceptorsEquivalent } from '../../src/core/acceptor-equivalence'
import { validateAutomaton } from '../../src/core/automaton'
import { codesOf } from '../../src/core/diagnostics'
import { acceptingRun, runsOf, setsOf } from '../../src/core/nfa'
import type { Automaton } from '../../src/core/types'
import { runToCompletion } from '../../src/simulation/headless'
import { ACCEPTOR_MAX_STEPS } from '../../src/simulation/level-checker'
import { createRun, stepForward } from '../../src/simulation/run'
import { nfaCases, type NfaCase } from './fixtures'

const fixture = nfaCases()
const automaton = (name: string): Automaton => {
  const a = fixture.automata[name]
  if (a === undefined) throw new Error(`unknown automaton ${name}`)
  return a
}
const contextOf = (c: NfaCase): AcceptorContext => ({
  alphabet: fixture.alphabet,
  trap: trapOfStage(fixture.stage),
  ...(c.nondeterminism === null ? {} : { nondeterminism: c.nondeterminism }),
})
const only = <K extends NfaCase['category']>(category: K) =>
  fixture.cases
    .filter((c): c is Extract<NfaCase, { category: K }> => c.category === category)
    .map((c) => [c.id, c] as const)

describe('nondeterministic acceptor golden cases', () => {
  it.each(only('validation'))('%s', (_id, c) => {
    const report = validateAutomaton(automaton(c.automaton), contextOf(c))
    expect(codesOf(report.errors)).toEqual([...c.expected.errors].sort())
    expect(codesOf(report.warnings)).toEqual([...c.expected.warnings].sort())
  })

  it.each(only('sets'))('%s', (_id, c) => {
    const a = automaton(c.automaton)
    const context = contextOf(c)
    expect(validateAutomaton(a, context).errors).toEqual([])
    const { start, steps } = setsOf(a, c.word)
    expect([start.states, ...steps.map((s) => s.to)]).toEqual(c.expected.sets)
    expect(runsOf(a, c.word, 0)).toMatchObject({ count: c.expected.runCount, more: false })
    expect(acceptingRun(a, c.word)?.states ?? null).toEqual(c.expected.acceptingRun)
    expect(runToCompletion(a, wordWorld(c.word), ACCEPTOR_MAX_STEPS, context)).toMatchObject({
      status: 'haltedNormally',
      verdict: c.expected.verdict,
      haltReason: c.expected.haltReason,
      steps: c.expected.steps,
    })
  })

  it.each(only('choose'))('%s', (_id, c) => {
    const created = createRun({
      automaton: automaton(c.automaton),
      initialWorld: wordWorld(c.word),
      maxSteps: ACCEPTOR_MAX_STEPS,
      acceptor: contextOf(c),
      runView: 'choose',
    })
    if (!created.ok) throw new Error(JSON.stringify(created.errors))
    let run = created.run
    const choices = [...c.choices]
    const states = [run.snapshot.stateId]
    while (run.snapshot.status !== 'haltedNormally' && run.snapshot.status !== 'error') {
      const choice = run.snapshot.choices === undefined ? undefined : choices.shift()
      if (run.snapshot.choices !== undefined && choice === undefined) throw new Error('out of choices')
      const before = run.snapshot.step
      run = stepForward(run, choice)
      if (run.snapshot.step > before) states.push(run.snapshot.stateId)
    }
    expect(choices).toEqual([])
    expect(states).toEqual(c.expected.states)
    expect(run.snapshot).toMatchObject({
      step: c.expected.steps,
      verdict: c.expected.verdict,
      haltReason: c.expected.haltReason,
    })
  })

  it.each(only('equivalence'))('%s', (_id, c) => {
    const context = contextOf(c)
    const result = acceptorsEquivalent(automaton(c.a), automaton(c.b), context)
    expect(result.equivalent ? null : result.shortest).toEqual(c.expected.word)
    const back = acceptorsEquivalent(automaton(c.b), automaton(c.a), context)
    expect(back.equivalent ? null : back.shortest).toEqual(c.expected.word)
  })
})
