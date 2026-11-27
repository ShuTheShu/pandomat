# Versioned exchange formats v1

File extensions and `format` identifiers: `panda-garden-world`, `panda-garden-level`, `panda-garden-project`, `panda-garden-pack`, `panda-garden-backup`. All have `schemaVersion: 1` and must be validated with JSON schemas. The identifiers keep the working title `panda-garden` although the app is called „Pandomat“ (PD-043), so files exported earlier stay valid.

World: `width`, `height`, `topology: 'torus'`, `panda: {x,y,direction}`, arrays `rocks`, `bonsais`, `blossoms` with coordinate objects or an equivalent, unambiguously documented schema; decoration separate. Minimum size 3 × 3.

Automaton: `startStateId`, `states[]` with `id`, `name`, `selectedSensors[]`; `transitions[]` with `id`, `from`, `to`, `conditions`, `actions[]` (0–20 actions, run in order as one step, PD-011). A state's `selectedSensors` holds at most five unique sensors and never both `onBlossom` and `blossomKind` (PD-033). The stop state has the reserved ID `STOP`, is not listed in `states[]` and is allowed only as `to` (PD-006). `conditions` names every selected sensor of the source state exactly once. Check foreign IDs, duplicates and `any` values according to [`specification/diagnostics-and-run-status.md`](specification/diagnostics-and-run-status.md).

Level: `id`, `revision`, metadata, optional `mode` (`program`, `direct`, `acceptor`), optional `maxActionsPerRule` (program levels, 1–20), optional `allowedSensors` (program levels: the sensors the level offers, ADR-105), `testCases[]` (main test and additional ones), each with world, `required`, `successCriteria`, `maxSteps`, `visibility:'visible'`; acceptor levels have `acceptor` instead of test cases; optional `guide`. Details: [`specification/level-and-project-model.md`](specification/level-and-project-model.md).

Project: project data with its own automaton, an optional sandbox world or level reference, optionally `editor.graph.nodes` (integer node positions per state ID and for `STOP`) and `updatedAt`; no mutation of the built-in level file.

IDs follow `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$` and never equal a member name of `Object.prototype` (`constructor`, `hasOwnProperty`, `isPrototypeOf`, `propertyIsEnumerable`, `toLocaleString`, `toString`, `valueOf`; ADR-095); all count and size limits are in PD-007. Canonical form and hashes: ADR-020; schema conventions and migrations: ADR-021.

Backup: `projects`, `customLevels`, `progress` kept separate. Revision and conflict handling explicit.

### Version behavior

Importing unknown versions is rejected with a helpful message; migration paths get before/after fixtures. Incoming JSON files are subject to size, depth and count limits before expensive conversions take place. Never silently overwrite the same level ID with a different revision. The schema files (`fixtures/schemas/`) are intended as the binding starting point for the agent implementation.
