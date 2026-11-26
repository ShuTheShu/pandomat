// Step-by-step guides (PD-013): following every guide with the real editor commands leads, step by
// step, to a program that completes the level; each step is done exactly by what it asks for.
import { describe, expect, it } from 'vitest'
import { BUILTIN_LEVELS } from '../../src/content/levels'
import { currentGuideStep, guideTargetKey, type GuideStep } from '../../src/core/guide'
import { testCasesOf } from '../../src/core/level'
import type { Level } from '../../src/core/types'
import {
  createProgramEditorStore,
  currentAutomaton,
  initialProgramEditorState,
} from '../../src/state/program-editor'
import { checkLevel, checkTestCase } from '../../src/simulation/level-checker'

const guided = BUILTIN_LEVELS.filter((l) => l.guide !== undefined)

/** Does what a step asks for, like a learner who follows the guide. */
function follow(step: GuideStep, store: ReturnType<typeof createProgramEditorStore>): void {
  const s = store.getState()
  const a = currentAutomaton(s)
  const stateId = (i: number) => a.states[i]?.id ?? ''
  const ruleId = (state: number, rule: number) =>
    a.transitions.filter((t) => t.from === stateId(state))[rule]?.id ?? ''
  const d = step.done
  switch (d.type) {
    case 'stateCount':
      for (let n = a.states.length; n < d.min; n++) store.getState().addState()
      return
    case 'sensors':
      for (const sensor of d.sensors) s.toggleSensor(stateId(d.state), sensor)
      return
    case 'ruleCount':
      s.addTransition(stateId(d.state))
      return
    case 'condition':
      s.setCondition(ruleId(d.state, d.rule), d.sensor, d.value)
      return
    case 'action':
      s.setAction(ruleId(d.state, d.rule), d.action ?? undefined)
      return
    case 'target':
      s.setTarget(ruleId(d.state, d.rule), d.to < 0 ? 'STOP' : stateId(d.to))
      return
    case 'confirm':
    case 'ran':
    case 'passed':
      return
  }
}

function passedMain(level: Level, store: ReturnType<typeof createProgramEditorStore>): boolean {
  const main = testCasesOf(level).find((tc) => tc.role === 'main')
  return main !== undefined && checkTestCase(currentAutomaton(store.getState()), main).outcome === 'pass'
}

describe('level guides', () => {
  it('there are three tutorials, each followed by a level with "Was muss ich jetzt tun?"', () => {
    const tutorials = BUILTIN_LEVELS.filter((l) => l.guide?.mode === 'tutorial')
    expect(tutorials).toHaveLength(3)
    for (const tutorial of tutorials) {
      const next = BUILTIN_LEVELS[BUILTIN_LEVELS.indexOf(tutorial) + 1]
      expect(next?.guide?.mode, `${tutorial.id} -> ${next?.id ?? ''}`).toBe('onRequest')
    }
  })

  it.each(guided.map((l) => [l.id, l] as const))(
    '%s: following the guide completes the level',
    (_id, level) => {
      const guide = level.guide
      if (guide === undefined) throw new Error('no guide')
      const store = createProgramEditorStore(initialProgramEditorState())
      const confirmed = new Set<number>()
      const run = () => ({ ran: false, passed: passedMain(level, store) })
      guide.steps.forEach((step, i) => {
        const before = currentGuideStep(guide, currentAutomaton(store.getState()), run(), confirmed)
        expect(before, `${level.id}: step ${String(i + 1)} reached in order`).toBeGreaterThanOrEqual(i)
        follow(step, store)
        if (step.done.type === 'confirm') confirmed.add(i)
        const after = currentGuideStep(guide, currentAutomaton(store.getState()), run(), confirmed)
        expect(after, `${level.id}: step ${String(i + 1)} "${step.text}" is done afterwards`).toBeGreaterThan(
          i,
        )
        expect(guideTargetKey(step.target)).not.toBe('')
      })
      const result = checkLevel(level, currentAutomaton(store.getState()))
      expect(result.ok && result.check.completed).toBe(true)
    },
  )
})
