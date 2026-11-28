# ADR-116: A passing run checks the other test worlds

**Status:** Accepted (2026-11-28; coding agent, on the project owner's decision PD-051)
**Applies to:** Pandomat v1
**Amends:** ADR-031 („Alle Gärten testen“ as a separate step), ADR-041 (the run hint `testAll`), ADR-056 (unlocking of „Alle Gärten testen“)

## Context
A level is completed when every required test world passes with the same program. Until now the learner tested the chosen world (animated), and a passing result unlocked the button „Alle Gärten testen“ in the summary below the world. Children did not see that this second step was needed (PD-051).

## Decision
- `recordFinishedRun` in `src/state/level-session.ts` records the run as before; when the result is `pass` and the level has more than one test world, it calls `testAll()` at once. `testAll` stays the headless check of all worlds (`checkLevel`) and stores every result; completion is unchanged.
- `ResultBanner` in `src/ui/learn/LevelStage.tsx` gets `others`: once every other required world has a current result, a passing banner says „Auch alle anderen Gärten klappen.“ or names the first failing world with a button „„‹Garten›“ ansehen“ (`data-guide="otherWorld"`) that selects it. Its banner then shows the stored failure with „… debuggen“. Acceptor levels use the word texts.
- `LevelSummary` no longer has the button; `canTestAll` and the texts `learn.testAll*`, `learn.testAllLocked`, `acceptor.testAllWords*`, `acceptor.summary.locked` are removed.
- The run hint `testAll` becomes `otherWorld` (`src/core/guide.ts`): after the last guide step, when the chosen world passed and the level is not completed, the help points to „… ansehen“.

## Alternatives
- **Keep the button, show a clearer hint under the result:** one click more, and the step stays unexplained for children.
- **Animate every world one after the other:** slow with several worlds; the headless check already gives the same result (the engine is deterministic).

## Consequences
- One test of a correct program completes a level with several worlds.
- E2E tests no longer press „Alle Gärten testen“; `e2e/levels.spec.ts` covers the failing other world.

## Evidence
- `src/state/levels.test.ts`: a passing run records the other worlds and completes L01; a failing run checks nothing else.
- `src/core/guide.test.ts`: the `otherWorld` hint.
- `e2e/levels.spec.ts`: „passing the chosen world checks the others at once; one that fails is one click away (PD-051)“.

## History
- 2026-11-28: written with PD-051.
