// Sandbox workspace: world editor, program editor and simulation wired together.
import type { StoreApi } from 'zustand/vanilla'
import { wordWorld } from '../core/acceptor'
import { BED_MAX_STEPS } from '../core/level'
import { bedContext, type BedStore } from './bed'
import { createProgramEditorStore, currentAutomaton, type ProgramEditorStore } from './program-editor'
import { createSimulationStore, type SimulationStore } from './simulation'
import { createWorldEditorStore, currentWorld, type WorldEditorStore } from './world-editor'

export interface Sandbox {
  readonly world: StoreApi<WorldEditorStore>
  readonly program: StoreApi<ProgramEditorStore>
  readonly simulation: StoreApi<SimulationStore>
  /** Acceptor projects (PD-012): the word to try instead of the world. */
  readonly bed?: StoreApi<BedStore>
}

export function createSandbox(
  world: StoreApi<WorldEditorStore> = createWorldEditorStore(),
  program: StoreApi<ProgramEditorStore> = createProgramEditorStore(),
  bed?: StoreApi<BedStore>,
): Sandbox {
  const simulation = createSimulationStore({
    world: () => (bed === undefined ? currentWorld(world.getState()) : wordWorld(bed.getState().word)),
    automaton: () => currentAutomaton(program.getState()),
    ...(bed === undefined
      ? {}
      : { maxSteps: () => BED_MAX_STEPS, acceptor: () => program.getState().acceptor }),
  })
  // Alphabet and help stage of the project decide validation and runs of the acceptor.
  bed?.subscribe((state, previous) => {
    if (state.alphabet !== previous.alphabet || state.stage !== previous.stage)
      program.getState().setAcceptorContext(bedContext(state))
    if (state !== previous) simulation.getState().markStale()
  })
  // PD-006: changing the program (not just its layout) or the world makes a running simulation stale.
  program.subscribe((state, previous) => {
    if (currentAutomaton(state) !== currentAutomaton(previous)) simulation.getState().markStale()
  })
  world.subscribe((state, previous) => {
    if (currentWorld(state) !== currentWorld(previous)) simulation.getState().markStale()
  })
  return bed === undefined ? { world, program, simulation } : { world, program, simulation, bed }
}
