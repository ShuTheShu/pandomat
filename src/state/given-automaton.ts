// The automaton shown read-only beside a build task (PD-079, chapters 3 and 5 of path 3): the
// automaton to convert. It never runs as the learner's program, so its idle simulation is its own
// and the marks of the learner's run never show on it.
import { wordWorld } from '../core/acceptor'
import { givenContextOf } from '../core/level'
import type { Level } from '../core/types'
import { createProgramEditorStore, currentAutomaton } from './program-editor'
import { programEditorStateFrom } from './projects'
import { createSimulationStore } from './simulation'
import { ACCEPTOR_MAX_STEPS } from '../simulation/level-checker'

export function createGivenAutomaton(level: Level) {
  const given = level.acceptor?.given
  const context = givenContextOf(level)
  if (given === undefined || context === undefined) return undefined
  const program = createProgramEditorStore({
    ...programEditorStateFrom({ automaton: given, layout: {} }, context),
    readOnly: true,
  })
  const simulation = createSimulationStore({
    world: () => wordWorld(level.acceptor?.words[0]?.word ?? []),
    automaton: () => currentAutomaton(program.getState()),
    maxSteps: () => ACCEPTOR_MAX_STEPS,
    acceptor: () => context,
  })
  return { program, simulation }
}
