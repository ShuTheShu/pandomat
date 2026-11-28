# Level editor and test world concept

**Access:** a separate mode „Level erstellen“ (Create level), for all users without login. The main navigation separates learning, sandbox and creating levels. Built-in levels are read-only; „Als eigenes Level kopieren“ (Copy as custom level) creates a copy with a new ID.

## Areas

1. **World:** grid and basic objects/decoration, position/facing direction, undo/redo.
2. **Task:** title, description, difficulty, hints, maxSteps, predefined goal conditions, solution type (program, direct control or acceptor) and, for program levels, „Nur eine Aktion pro Regel“ (only one action per rule, `maxActionsPerRule: 1`, ADR-091) and „Sensoren in diesem Level“ (sensors in this level, `allowedSensors`, ADR-105).
3. **Test worlds:** the same rules as the main world; create/duplicate a world; each one visible, selectable and fully debuggable.
4. **Playtest:** one shared automaton runs against every world; a warning for custom levels without a reference solution.

A level is neither a UI screenshot nor an executable script. The available success criteria are enum-based and serializable; no `eval` and no imported functions.

## Test and debugger run

When the chosen world passes, the app checks every required world independently (PD-051) in its own world snapshot with the unchanged automaton. The result shows `pass|fail|error|stepLimitExceeded|cancelled` (definition: `specification/diagnostics-and-run-status.md` §8), the steps and the specific failed condition. „Debuggen“ (Debug) opens the correct world with snapshot/automaton and single-step/backward controls. Simulation never changes the author's data.

## Export and reference solution

`.pmlevel.json` stores tasks/tests. `.pmpack.json` bundles levels. Learning progress and student programs are *not* in level packs. Built-in levels must be validated in the repo by a reference automaton in CI; custom levels without a reference transparently show „Lösbarkeit nicht bestätigt“ (Solvability not confirmed).
