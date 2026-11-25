// Sandbox workspace: world editor, program editor and simulation wired together.
import type { StoreApi } from 'zustand/vanilla'
import { createProgramEditorStore, currentAutomaton, type ProgramEditorStore } from './program-editor'
import { createSimulationStore, type SimulationStore } from './simulation'
import { createWorldEditorStore, currentWorld, type WorldEditorStore } from './world-editor'

export interface Sandbox {
  readonly world: StoreApi<WorldEditorStore>
  readonly program: StoreApi<ProgramEditorStore>
  readonly simulation: StoreApi<SimulationStore>
}

export function createSandbox(
  world: StoreApi<WorldEditorStore> = createWorldEditorStore(),
  program: StoreApi<ProgramEditorStore> = createProgramEditorStore(),
): Sandbox {
  const simulation = createSimulationStore({
    world: () => currentWorld(world.getState()),
    automaton: () => currentAutomaton(program.getState()),
  })
  // PD-006: changing the program (not just its layout) or the world makes a running simulation stale.
  program.subscribe((state, previous) => {
    if (currentAutomaton(state) !== currentAutomaton(previous)) simulation.getState().markStale()
  })
  world.subscribe((state, previous) => {
    if (currentWorld(state) !== currentWorld(previous)) simulation.getState().markStale()
  })
  return { world, program, simulation }
}
