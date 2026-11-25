// World editor bound to one test world of a custom level: every committed world change is written
// back to the level through the library (revision rules of PD-004 apply there).
import type { StoreApi } from 'zustand/vanilla'
import { setTestCaseWorld } from '../core/level-commands'
import { findLevel, type LevelLibraryStore } from './level-library'
import {
  createWorldEditorStore,
  currentWorld,
  initialWorldEditorState,
  type WorldEditorStore,
} from './world-editor'

export function createTestWorldEditor(
  library: StoreApi<LevelLibraryStore>,
  levelId: string,
  testCaseId: string,
): StoreApi<WorldEditorStore> {
  const testCase = findLevel(library.getState(), levelId)?.level.testCases.find((tc) => tc.id === testCaseId)
  if (testCase === undefined) throw new Error(`test world editor: unknown ${levelId}/${testCaseId}`)
  const store = createWorldEditorStore(initialWorldEditorState(testCase.world))
  store.subscribe((state, previous) => {
    const world = currentWorld(state)
    if (world !== currentWorld(previous)) {
      library.getState().editCustom(levelId, (level) => setTestCaseWorld(level, testCaseId, world))
    }
  })
  return store
}
