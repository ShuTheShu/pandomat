# ADR-105: Sensors a level withholds (`allowedSensors`)

**Status:** Accepted (2026-11-26; delegated to the coding agent by the project owner, PD-037)  
**Applies to:** Panda Garden v1

## Context
Tester feedback #20: in „Die versteckte Blüte“ (L20, the hidden blossom) the learner can copy the program of the level before and solve it with „Auf Blüte“ (on blossom), so the new sensor „Bonsai vorne“ (bonsai ahead) is never needed. Until now, which sensors the editor offers depended only on the learning path (ADR-045): a sensor appears from the level that introduces it and stays. That is presentation only: a sensor a state already selects is always shown, nothing checks a program against it, and own levels and copies offer every sensor. PD-037 decides that a level may withhold sensors.

## Decision
- **Field:** optional top-level `allowedSensors` (array of distinct sensor ids, at most six) in program levels (`mode` missing or `program`), schema version 1 as in ADR-073. Missing means every sensor. The level command `setAllowedSensors` stores the chosen sensors in the order of `SENSORS` and removes the field when all six are chosen. In direct-control and acceptor levels the field is the level error `TASK_SPEC_MISMATCH` (`part: allowedSensors`); `setMode` drops it there.
- **Rule, not a requirement:** the field is a program rule like `maxActionsPerRule` (ADR-091). `programRulesOf(level)` passes it as `ProgramRules.sensors`; phase 2 of `validateAutomaton` reports every selected sensor that is not allowed as the **error** `SENSOR_NOT_AVAILABLE` (target: the state, param `sensor`). Such a program does not start, single steps are blocked and the level checker reports the error, exactly like `MULTIPLE_ACTIONS`. The given program of a predict or distinguish level must respect it (`TASK_SPEC_MISMATCH`).
- **Editor:** `sensorsAvailableAt(levelId)` (learning path, ADR-045) leaves out the sensors a built-in level withholds; `offeredSensors(path, allowed)` in `level-session.ts` gives the editor the intersection, and for levels off the path the allowed sensors alone. As before, a sensor a state already selects stays visible, so the learner can switch it off after the error.
- **Level editor:** „Sensoren in diesem Level“ (sensors in this level) with one checkbox per sensor for program levels.
- **Semantics:** the field belongs to `levelSemantics` (revision rule, ADR-055) and to the shape of a level session (`workspace.ts`).
- **Independent check:** `tools/validate_bundle.py` validates references, given programs and golden cases with the same rule (`allowed_sensors`).

## Alternatives
- **A per-level list in `learn-path.json`:** rejected; it would only hide the checkbox on the path, a copied level would lose it, and a saved program with the sensor would still pass.
- **A requirement that blocks completion but not runs** (like `maxStates`, ADR-101): rejected; in this level the panda simply has no such sensor, so a program that asks it cannot be run, the same reasoning as for `MULTIPLE_ACTIONS`. The error names the sensor, so the learner knows what to change.
- **A list of forbidden sensors:** rejected; an allow list reads the same in the file and in the editor („Sensoren in diesem Level“) and stays correct if a sensor is ever added.

## Consequences
- New diagnostic code `SENSOR_NOT_AVAILABLE` (catalog, `de.json`). Golden cases: `VAL-SENSOR-NOT-AVAILABLE` (`automaton-cases.json`, `rules.sensors`), `LVL-ALLOWED-SENSORS-*` (`task-cases.json`).
- L20 „Die versteckte Blüte“ (revision 2) allows `rockFront` and `bonsaiFront` only.
- No change to the engine API beyond `ProgramRules`; existing files stay valid.

## Evidence
- `src/core/task-commands.test.ts` (command, semantics, error), `src/state/task-types.test.ts` (offered sensors, a withheld sensor blocks the run and completion), `src/ui/create/AllowedSensorsField.test.tsx`.
- `tests/golden/automaton-cases.test.ts`, `tests/golden/task-cases.test.ts`, `tests/golden/learn-path.test.ts` (every reference uses only offered sensors), `tools/validate_bundle.py`.

## History
- 2026-11-26: recorded with PD-037 (tester feedback #20).
