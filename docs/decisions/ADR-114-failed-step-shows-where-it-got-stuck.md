# ADR-114: A failed step keeps where the panda got stuck, for showing it

**Status:** Accepted (2026-11-27; coding agent, on the project owner's decision PD-049)
**Applies to:** Pandomat v1

## Context
A step whose action fails is rolled back completely (PD-005, ADR-007). The snapshot of the run kept the world and the `lastStep` of the step before, and the diagnostic carried `transitionId` and `actionIndex`, but no view used them. The owner saw the panda in front of a rock with „Letzte Regel: Regel 3“ and „Felsen vorne: nein“, while rule 1 had failed on its 6th action one cell further on (PD-049).

## Decision
- `applyActions` (`src/core/actions.ts`) also returns `stuck`, the world after the actions before the failing one.
- `executeStep` (`src/simulation/step.ts`) returns `failed: FailedStep` with step, state, rule, sensor values, actions, `actionIndex` and that world. `stepForward` (`src/simulation/run.ts`) puts it into the snapshot as `failedStep`. `world`, `step`, `lastStep`, the history and every result stay as before: the rollback is unchanged, `failedStep` is only for showing.
- The simulation store animates the failed step up to the stuck world (`stepFrames`).
- `SimulationWorldPane` draws `failedStep.world` and marks the cell named by the diagnostic; `ProgramPane` passes `failed` in `ActiveMarks`, so `TransitionTable`, `ActionList` and `ActionText` mark the rule and the action; `DebuggerPanel` shows the failed step.
- Runtime error texts start with `{at}`. `formatDiagnostic` fills it with „Schritt {step}“; `describeDiagnostic`, which knows the program, says „Schritt 3, Regel 1 in „Zustand 1“, 6. Aktion „Vorwärts““ (`runError.atAction`).

## Alternatives
- **Change the semantics and keep the partial world:** rejected; success criteria, prediction tasks and the reference checker rely on the full rollback, and a later „Schritt zurück“ would have no defined step to return to.
- **Only change the text:** rejected; the picture of the panda in front of the rock and the marked rule 3 contradicted any text.
- **Recompute the stuck world in the UI from the diagnostic:** rejected; it would repeat engine logic outside the engine (ADR-019).

## Consequences
- Snapshots of failed runs carry one more world; failed runs end, so there is at most one per run.
- Acceptors are unaffected: their errors have no action that fails.

## Evidence
- `src/simulation/step.test.ts`: the owner's detour fails in rule 1 at action 6 with the panda on (3 | 0) facing south; the run still keeps the world before the step.
- `src/ui/program/TransitionTable.test.tsx`: the failed rule and action are marked, the last rule is not; the message names step, rule and action.
- `e2e/program.spec.ts`: „a failed step shows where the panda got stuck, the rule and the action (PD-049)“, with axe.

## History
- 2026-11-27: written with PD-049.
