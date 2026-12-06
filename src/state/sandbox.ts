// Sandbox workspace: world editor, program editor and simulation wired together.
import type { StoreApi } from 'zustand/vanilla'
import { wordWorld } from '../core/acceptor'
import { BED_MAX_STEPS } from '../core/level'
import { bedContext, type BedStore } from './bed'
import {
  createProgramEditorStore,
  currentAutomaton,
  currentProgram,
  programBlocked,
  type ProgramEditorStore,
} from './program-editor'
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
      : {
          maxSteps: () => BED_MAX_STEPS,
          acceptor: () => program.getState().acceptor,
          // A pattern runs only once it parses (PD-081).
          blocked: () => programBlocked(currentProgram(program.getState()), program.getState().acceptor),
        }),
  })
  // Alphabet and level rule of the project decide validation and runs of the acceptor.
  bed?.subscribe((state, previous) => {
    if (
      state.alphabet !== previous.alphabet ||
      state.stage !== previous.stage ||
      state.nondeterminism !== previous.nondeterminism
    )
      program.getState().setAcceptorContext(bedContext(state))
    if (state !== previous) simulation.getState().discardRun()
  })
  // Changing the program (not just its layout) or the world resets the debugger: what it shows always
  // belongs to the current program (tester feedback #17, ADR-103; formerly a "stale" run, PD-006).
  program.subscribe((state, previous) => {
    if (currentAutomaton(state) !== currentAutomaton(previous)) simulation.getState().discardRun()
  })
  world.subscribe((state, previous) => {
    if (currentWorld(state) !== currentWorld(previous)) simulation.getState().discardRun()
  })
  return bed === undefined ? { world, program, simulation } : { world, program, simulation, bed }
}
