# ADR-108: Playback paced by actions – steps without an action take no time, the paw trail grows per action

**Status:** Accepted (2026-11-27; requested by the project owner, implementation details by the coding agent)  
**Applies to:** Panda Garden v1

## Context
- Since [ADR-103](ADR-103-editor-and-debugger-after-tester-feedback.md) §6 a running test waits one interval per action after a step, at least one: a rule without an action still took one interval, and the first step came one interval after „Start“.
- The paw trail came from the snapshot after the whole step. While a step with three moves was played, all three marks appeared at its start, ahead of the panda.
- The project owner on 2026-11-27: „Die Pfotenspur einer Regel mit mehreren Aktionen erscheint gleich zu Beginn des Schritts.“ (The paw trail of a rule with several actions appears right at the start of the step.) The owner suggested treating several actions on an edge like several edges with one action each, and: „Genauso sollten Kanten ohne Aktion keine Zeit brauchen.“ (In the same way, edges without an action should take no time.)

## Decision
The engine is unchanged: a rule's actions are still one atomic step (`game-semantics.md` §6); step counts, the step limit, the debugger history and „Einzelschritt“ (Single step) stay as they are. Only the playback of a running test follows the actions:
- **Time per action only:** after a step with n actions the clock waits n intervals (`stepInterval(speed, n)` = interval × n). A step without an action takes no time.
- **Steps without an action run on in the same tick** up to the next step with an action, which is then played; the debugger still records each of them. A run whose last steps have no action (for example the rule to „Stopp“) ends right after the last played action. A loop of steps without an action reaches the step limit without waiting (at most 500 steps per tick, as at „maximal“).
- **The first step follows „Start“ at once**, because nothing has been played before it.
- **The paw trail grows action by action:** the animation of a step carries the trail after each of its actions (`StepAnimation.trails`, built by `stepTrails`). The mark of a move appears when that move starts, as it does for a step with one move.
- „Einzelschritt“ still stops after every step, also after one without an action, so the debugger can show each change of state.

## Alternatives
- **Split the engine step into one step per action:** would change the semantics (sensors read once per rule, step counts, step limit, golden fixtures); the owner asked for the presentation. Playing each action as if it were its own step gives the same picture.
- **A short fixed time for steps without an action:** the owner asked for none; the change of state is still visible in the debugger and in single steps.
- **Derive the marks in the renderer from the frames:** would duplicate the trail rules (latest mark per cell, the limit of 300 marks) outside `trail.ts`.

## Consequences
- `stepInterval`, `tick` and the `silent` check in `src/state/simulation.ts`; `stepTrails` and the `earlier` parameter of `trailOf` in `src/simulation/trail.ts`; `WorldRenderer.animate(…, trails)` in `src/render/world-renderer.ts`; `WorldView`; `LevelStage` waits for the played actions only (no wait after a last step without an action).
- Because the first step follows at once, the simulation view can get the first animation before it has drawn anything; `animate` then starts from the first frame with a fitting camera instead of jumping to the last frame.
- Amends ADR-103 §6 (no minimum of one interval).

## Evidence
- `src/state/sandbox.test.ts`: `steps without an action take no time; the debugger still records each of them (ADR-108)`, `a loop of steps without an action runs into the step limit without waiting`, `the animation of a step carries the paw trail after each of its actions (ADR-108)`, and the adapted clock tests.
- `src/simulation/trail.test.ts`: `grows action by action while a step is played …`, `continues an earlier trail exactly like the whole way at once`.
- E2E `e2e/levels.spec.ts` „a test is an animated run with adjustable speed …“: the shorter run of the L01 walker made its timing-dependent pause click fail once in WebKit under load; the test now holds the page clock (`page.clock`) while it clicks.
- Manual check in Chromium at „langsam“ (slow) with a rule of three moves: screenshots every 230 ms show the panda moving cell by cell, each mark appearing with its move, and the next step after three intervals; before the fix all marks appeared at the start of the step.

## History
- 2026-11-27: recorded after the owner's request; amends ADR-103 §6.
