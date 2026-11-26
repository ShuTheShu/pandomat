# ADR-092: „Auf Blüte“ and „Blüte?“ exclude each other

**Status:** Accepted (2026-11-26; decision of the project owner, implementation by the coding agent; implements PD-033)  
**Applies to:** Panda Garden v1

## Context
Since the sensor „Blüte?“ (`blossomKind`, ADR-082) there are six sensors, but the schema allows five per state. The editor did not limit the selection: a state with all six sensors ran, was saved, failed the schema on the next start and was quarantined. Coverage also counted impossible combinations such as "no blossom, but a white one". The project owner decided: "Wir brauchen nie „Blüte?“ und „Auf Blüte“ gleichzeitig."

## Decision
- `exclusiveSensorOf` in `src/core/sensors.ts` pairs `onBlossom` and `blossomKind`. A state selecting both is the structure error `EXCLUSIVE_SENSORS`; a sensor listed twice is `DUPLICATE_SENSOR`. Both are phase-1 errors, so such a program never runs.
- `setSelectedSensors`/`toggleSensor` refuse the pair. The sensor picker locks the other chip, says why (visible hint and screen-reader description), and keeps it switchable once the first sensor is removed.
- The independent Python check implements the same rule.

## Alternatives
- **Swap automatically when the other sensor is ticked:** rejected; conditions of `onBlossom` cannot be translated into `blossomKind` without guessing, and a silent change would surprise learners.
- **Only raise the schema limit to six:** rejected; the combination has no meaning and would still count impossible cases.

## Consequences
- At most five sensors per state hold by construction; the random automaton generator of the property tests follows the rule.
- New golden validation case `VAL-EXCLUSIVE-BLOSSOM-SENSORS`.

## Evidence
`src/core/automaton-commands.test.ts`, `tests/golden/automaton-cases.test.ts`, the pixel baseline `table-0-1-5-sensors`, `python tools/validate_bundle.py`.

## History
- 2026-11-26: recorded after the repository review found the quarantine bug.
