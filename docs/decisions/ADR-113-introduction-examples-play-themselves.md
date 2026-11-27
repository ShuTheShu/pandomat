# ADR-113: Examples of an introduction play themselves in a garden

**Status:** Accepted (2026-11-27; coding agent, on the project owner's choice PD-048)  
**Applies to:** Pandomat v1

## Context
PD-048 replaces the editable examples of the introductions with examples to watch: the panda plays the program in a small garden, again and again, and the program can be changed only on request. Until now an example was a program editor with a simulation that never ran (it only existed so the table could mark a rule), on a placeholder 5 × 5 world. Examples have no garden of their own in `lessons.json`.

## Decision
- Every `LessonExample` has a `world` (`src/core/lesson.ts`). The eleven built-in examples got small gardens that show what their text says; `src/state/lessons.test.ts` runs each one headless and pins its outcome (ten end normally, the open spot of „Ein halbes Programm“ (half a program) runs into the step limit).
- `createLessonExample` (`src/state/lessons.ts`) starts the editor **read-only**; `tryIt()` makes it editable, and `reset()` keeps that. The simulation uses the example's garden with a fixed step limit of 12 (`EXAMPLE_MAX_STEPS`).
- `loop()` plays the example at speed „langsam“ (slow): after each run ends it waits `EXAMPLE_PAUSE_MS` (2.5 s) and starts again, and after every change of the program it starts again after `EXAMPLE_CHANGE_MS` (0.6 s). It returns the function that pauses it. The state layer owns the timers, so a unit test drives them with fake timers.
- `Example` in `LessonPage.tsx` shows the garden (`SimulationWorldPane`, compact) above the program and calls `loop()` only while the example is on screen (`IntersectionObserver`) and not paused. „Anhalten“ / „Abspielen“ (pause / play) is a toggle button. With „Bewegung reduzieren“ (reduce motion) or `prefers-reduced-motion` the example starts paused. The task „Probier es aus“ (try it) appears after „Selbst ausprobieren“ (try it yourself).
- `SimulationWorldPane` takes its heading id from `useId`, because an introduction can show several gardens.
- An example with table and graph presses the other view by itself before each new run (`loop(onRound)`), until the learner picks a view or clicks „Selbst ausprobieren“; then it starts again in its first view. What cannot be watched in a garden (renaming a state) is a figure instead: `renameState` shows three pictures lit one after the other.

## Alternatives
- **A recorded animation (video or SVG) per example:** rejected; it would not follow a change of the program, and eleven recordings would have to be kept in step with the engine.
- **Play only on a button press:** rejected for the default; the owner wants children to see what happens without doing anything. It is the behaviour with reduced motion.
- **Garden beside the program:** tried; the table became too narrow and the canvas did not size inside the grid column. The garden stands above the program.

## Consequences
- An introduction with examples runs timers while an example is on screen; off-screen and paused examples cost nothing.
- E2E tests click „Selbst ausprobieren“ before they edit an example; new tests check the self-playing example and the reduced-motion start.

## Evidence
- `src/state/lessons.test.ts`: read-only until `tryIt`, the loop with its pauses and the restart after a change; every example garden is valid and shows its outcome.
- `e2e/lessons.spec.ts`: the example plays and marks the rule in use, is read-only until „Selbst ausprobieren“, and waits for „Abspielen“ with reduced motion.

## History
- 2026-11-27: written with PD-048.
- 2026-11-27: the graph example switches by itself, renaming became a figure (owner's note on L49).
