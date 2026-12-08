// Step-by-step guides (PD-013): following every guide with the real editor commands leads, step by
// step, to a program that completes the level; each step is done exactly by what it asks for. A level
// with a start program (PD-034) is followed from its start program, as the learner sees it.
import { describe, expect, it } from 'vitest'
import { BUILTIN_LEVELS } from '../../src/content/levels'
import { currentGuideStep, guideTargetKey, type GuideStep } from '../../src/core/guide'
import { acceptorContextOf, testCasesOf } from '../../src/core/level'
import { taskType, type Level } from '../../src/core/types'
import {
  createProgramEditorStore,
  currentAutomaton,
  initialProgramEditorState,
} from '../../src/state/program-editor'
import { checkLevel, checkTestCase, checkWord } from '../../src/simulation/level-checker'
import { followGuideStep } from '../../src/state/guide-demo'
import { programEditorStateFrom } from '../../src/state/projects'

const guided = BUILTIN_LEVELS.filter((l) => l.guide !== undefined)

/** Does what a step asks for, like a learner who follows the guide (the same code plays the demo). */
function follow(step: GuideStep, store: ReturnType<typeof createProgramEditorStore>): void {
  followGuideStep(step, store)
}

function passedMain(level: Level, store: ReturnType<typeof createProgramEditorStore>): boolean {
  const automaton = currentAutomaton(store.getState())
  // An acceptor level passes its first example word (PD-012).
  const context = acceptorContextOf(level)
  const word = level.acceptor?.words[0]
  if (context !== undefined && word !== undefined)
    return checkWord(automaton, word, context).outcome === 'pass'
  const main = testCasesOf(level).find((tc) => tc.role === 'main')
  return main !== undefined && checkTestCase(automaton, main).outcome === 'pass'
}

describe('level guides', () => {
  it('there are seven building tutorials, each followed by a level with "Was muss ich jetzt tun?"', () => {
    const tutorials = BUILTIN_LEVELS.filter((l) => l.guide?.mode === 'tutorial')
    // Path 3 opens with a guide that reads along (PD-079, PD-082): choosing a run in „Lauf finden“.
    // L66 needs none since „Mitlaufen“ (PD-085): the table itself is the task. The first state table
    // fills its first row together with the learner, then lets go; so does the first table of sets
    // of states (PD-093), and the jump table its row A (PD-098).
    expect(tutorials.filter((l) => taskType(l) !== 'build').map((l) => l.id)).toEqual([
      'L104-die-tabelle-eines-automaten',
      'L64-finde-einen-lauf',
      'L107-mengen-in-der-tabelle',
      'L115-die-sprungtabelle',
    ])
    const building = tutorials.filter((l) => taskType(l) === 'build')
    // Path 3 adds the first conversion, the first jump and the first removal of a jump (PD-079);
    // path 4 the first automaton built from a pattern (PD-081).
    expect(building.map((l) => l.id).slice(-4)).toEqual([
      'L74-aus-mengen-werden-zustaende',
      'L78-erst-luecken-dann-bambus',
      'L83-ohne-spruenge',
      'L97-ein-baustein-pro-zeichen',
    ])
    expect(building).toHaveLength(7)
    for (const tutorial of building) {
      const next = BUILTIN_LEVELS[BUILTIN_LEVELS.indexOf(tutorial) + 1]
      expect(next?.guide?.mode, `${tutorial.id} -> ${next?.id ?? ''}`).toBe('onRequest')
    }
  })

  it.each(guided.map((l) => [l.id, l] as const))(
    '%s: following the guide completes the level',
    (_id, level) => {
      const guide = level.guide
      if (guide === undefined) throw new Error('no guide')
      const start = level.start?.automaton
      const store = createProgramEditorStore(
        start === undefined
          ? initialProgramEditorState(acceptorContextOf(level))
          : programEditorStateFrom({ automaton: start, layout: {} }, acceptorContextOf(level)),
      )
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
      // „Was passiert?“ and „Lauf finden“ are completed by answers and chosen runs; their guide only
      // has to come to an end.
      if (taskType(level) !== 'build') {
        expect(currentGuideStep(guide, currentAutomaton(store.getState()), run(), confirmed)).toBe(
          guide.steps.length,
        )
        return
      }
      const result = checkLevel(level, currentAutomaton(store.getState()))
      expect(result.ok && result.check.completed).toBe(true)
    },
  )
})
