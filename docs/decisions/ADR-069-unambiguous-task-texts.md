# ADR-069: Task texts are unambiguous and checked against all test worlds

**Status:** Accepted (2026-11-25, extended 2026-11-26; feedback of the project owner, implementation details by the coding agent)  
**Applies to:** Panda Garden v1

## Context
- After M5 (2026-11-25) the owner asked for more detailed task texts that say what holds in all worlds; the exact goals should appear only on failure.
- On the release candidate `1.0.0-rc.1` (2026-11-26) the owner found that in level „Einmal rundherum“ (Once around) it was unclear which cells the panda should enter – only its own row or also the cells above and below. He asked to check every level for unambiguous tasks.

## Decision
- Task texts name the arrangement, what differs between the worlds, and the helpful sensor.
- Every location statement in a task text is checked against all test worlds in `tests/golden/level-descriptions.test.ts`.
- Texts are never a success rule; changing them keeps the revision (PD-004, ADR-055).
- Every level was read with text, worlds and goals against each other. Found and changed:

| Level | Finding | Change | Revision |
|---|---|---|---|
| L24 „Einmal rundherum“ | Unclear which cells are meant. Also, stopping immediately passed all goals because there was no blossom in the garden. | Corridor between two rows of rocks. A blossom in the corridor must be collected. Third test world in which the blossom lies right next to the start. New text and hints. | 1 → 2 |
| L23 „Hin und her“ (Back and forth) | The text speaks of a „Gang“ (corridor), but above and below were open cells. | Rows of rocks above and below, the text names them. | 1 → 2 |
| L03 „Mehrere Blüten“ (Several blossoms) | „Halte vor dem Felsen an“ (Stop in front of the rock) was not checked. Stopping on the last blossom still passed. | Goal "panda directly in front of the rock" added, text: „direkt vor dem Felsen“ (directly in front of the rock). | 1 → 2 |
| L11 „Blüten pflanzen“ (Plant blossoms) | „zwei Felder vor dir steht ein Felsen“ (two cells in front of you is a rock) left open whether two or three cells were meant. | Reworded: „Vor dir liegen zwei freie Felder, dahinter steht wieder ein Felsen.“ (In front of you are two free cells, behind them is a rock again.) | unchanged |
| L06, L08 | „dort“ (there) was not unambiguous. | The target cell is named explicitly. | unchanged |

## Alternatives
No alternatives were recorded.

## Consequences
ADR-035 applied the same location check to all new levels; the readability rules of ADR-075 apply to the same texts.

## Evidence
`tests/golden/level-descriptions.test.ts` (L03, L11, L23 and L24 and all later levels against all test worlds); `tests/golden/reference-levels.test.ts`.

## History
- Task-text rule from ADR-034 (2026-11-25); review of all 32 levels from ADR-037 (2026-11-26). Merged into this record on 2026-11-26.
