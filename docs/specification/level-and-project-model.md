# Level, test world, project, and progress model

## 1. Four separate document types

**World:** grid size/topology/panda/blossoms/rocks/bonsais/decorative layers. No automaton, no learning results.

**Level:** ID/revision/metadata/main test world/further visible test worlds, check conditions/step limit/hints; no learner automaton. A test world is fully debuggable. Shipped levels have separate machine-readable reference solutions.

**Project:** own automaton, editable work state (world in sandbox mode; for sandbox acceptors instead `acceptor: {alphabet, stage, word}`, PD-012), associated level (`id`, `revision`), and editable UI information in the `editor` section (node positions of the graph, ADR-022). The layout does not belong to the automaton and is not part of the automaton hash. Project changes must never change a built-in level.

**Progress/Backup:** locally stored status values and artifacts; progress is not disclosed by a project or level export.

## 2. Level structure

Main fields: `format`, `schemaVersion`, `id`, `revision`, `metadata` (`title`, `description`, `author`, `difficulty` 0–5, optional `story`, `tags`), optional `mode` (`program` | `direct` | `acceptor`, missing = `program`; `direct` = solution by direct control, „Fertig“ (Done) counts as a normal halt, ADR-072; `acceptor` = recognize a language, PD-012), optional `maxActionsPerRule` (program levels only, integer 1–20, usually 1: longer rules are the error `MULTIPLE_ACTIONS`, PD-011, ADR-091; dropped when the mode becomes `direct` or `acceptor`), optional `allowedSensors` (program levels only, distinct sensor ids: the sensors the level offers; another selected sensor is the error `SENSOR_NOT_AVAILABLE`; missing = every sensor; PD-037, ADR-105), optional `sourceLevel` (`{id, revision}` of the copied original), `testCases[]`, `hints[]`, optional `guide` (`mode: tutorial` = step-by-step guide, `onRequest` = next step on „Ich komme gar nicht weiter“ (I'm completely stuck); PD-013, ADR-041, ADR-047). Guide targets and checks of kind `action` have an optional `index`, the position in the rule's action sequence (default 0).

**Further task types** (PD-034, ADR-096 to ADR-101), all optional:
- `task`: missing = build a program; `{type: 'predict', program?, questions[]}` = „Was passiert?“ (What happens?) with 1–10 questions `{id, kind, testCaseId?, step?}` whose answers the app computes from `program`; `{type: 'distinguish', programs: [A, B], names: [a, b]}` = „Gleich oder verschieden?“ (Same or different?), only in acceptor levels with empty `acceptor.words`.
- `start: {purpose: 'fix' | 'complete' | 'continue', automaton, fromLevel?}`: a build level begins with this program; `continue` takes over the learner's passing program of `fromLevel` and falls back to `automaton`.
- `locks: {editable?, lockedStates?, lockedRules?}` (only with `start`): the kinds of change allowed against the start program and the states and rules that stay as given.
- `maxStates` (1–50) and `offerSplit: false` (build levels).

A level project may additionally hold `start` (the start snapshot of a „Baue weiter“ level) and `answers` (the answers of a predict level by question id).

`mode`, the test worlds and their criteria and limits, the acceptor specification, `maxActionsPerRule`, `allowedSensors` and the fields of the further task types form the level semantics; changing them after progress exists creates a new revision (PD-004, ADR-055). A test world's `name` is display text and not part of it (ADR-106).

**Acceptor level** (PD-012, ADR-040): `testCases` is empty; `acceptor` contains `alphabet` (`none` and one or two blossom kinds), `stage` (`explicit` | `readsForward` | `acceptingStates` | `classic`, kept from the former help stages; it stores the level rule: `classic` = „Ohne Falle“, every other value = „Mit Falle“, written as `explicit`; PD-076, ADR-133), and `words[]` (1–63 entries `{id, word, expected: accept|reject}`, at most 40 symbols per word; none in a „Gleich oder verschieden?“ (distinguish) level, ADR-099). The first word is the main word. Optional `metadata.languageNotation` as pure display text. Success: every word is judged correctly, and under „Mit Falle“ no case is open. Changing words, verdicts, alphabet, or level rule changes the level semantics (new revision). `fixtures/schemas/level-v1.schema.json` is binding. A test case has `id`, `name`, `role: main|additional`, `required: boolean`, `world`, `successCriteria: {all:[...]}`, `maxSteps`, and `visibility: visible` (the only value allowed in v1). At least one main case; unique IDs. A level is **not an arbitrary script**.

Criteria in v1: `haltedNormally`, `noBlossomsRemaining`, `pandaAt`, `pandaFacing`, `blossomAt`, `noBlossomAt`, `bonsaiAt`; `noBlossomsRemaining` and `blossomAt` have an optional field `kind` (blossom kind, PD-012). `noBlossomAt` asks for a square without bamboo of any kind (ADR-149); together with `blossomAt` on the same square it gives the warning `CONFLICTING_CRITERIA`. The step limit is not a criterion but the mandatory field `maxSteps` of the test world (PD-005). Combined through `all`, not arbitrary JS. `haltedNormally` appears explicitly in `successCriteria.all` of every test world. Exactly one test world has `role: main` and is `required: true`. `required=false` is informative and must not wrongly prevent `completed`.

## 3. Test worlds and debugger

Every run starts with an **identical automaton snapshot** but an independent world snapshot. When testing all worlds, they are evaluated in a deterministic order with a defined step limit. The result for each world: status, step count, criteria result, error diagnostic, and the associated hashes/revisions of level and automaton. Clicking `Debuggen` (Debug) opens exactly this world and allows single steps, jumping back, and inspecting states/sensors. Changing the automaton invalidates old test results; new runs reset every test world.

## 4. Reference solutions

Every **shipped** level has a stored reference Mealy automaton in `fixtures/levels/` (file `seed-reference-automata.json`, format `pandomat-seed-reference-automata`; later equivalently `fixtures/levels/reference/<levelId>.r<revision>.json`), separate from the level files. The full runner must run it unchanged against **all required worlds** and meet the goals after a normal halt. These fixtures are part of the CI suite and must be versioned with the level revision and engine schema.

Predict levels need no reference automaton (their given program is checked to answer every question); distinguish levels store a reference answer (`{levelId, revision, answer}`) instead of an automaton (PD-003 as amended by PD-034).

For self-made levels, a reference solution is optional; predict and distinguish levels count as solvable once they are valid and every question has an answer; if no validated reference solution exists, the editor shows **„Lösbarkeit nicht bestätigt“** (solvability not confirmed). A general automatic search for solutions is not required. Reference solutions are not part of end-user level packs unless explicitly exported.

## 5. Write protection and level editing

Built-in levels are immutable; whether a level is built in follows only from its origin in the app bundle (PD-008). `Als eigenes Level kopieren` (copy as custom level) creates a new stable ID `custom-<UUID>` with `sourceLevel: {id, revision}`; the copy belongs to the local library. The level editor is accessible to all users without sign-in. Preview and editing are separate modes. Test worlds in learning mode are read-only but may be copied into the sandbox.

## 6. Local progress

Key `(levelId, levelRevision)`, status `notStarted`, `inProgress`, `completed`; `completed` only after success on all required worlds. A failed repetition does not reset a confirmed `completed` of the same revision. A new revision does not automatically count as completed; the old history stays visible. The learner's project file is separate; a deletable project need not automatically delete the historical level success.

## 7. Persistence, backup, and migration

IndexedDB locally, versioned schemas, reliable autosave and regular debouncing, also when the app is paused. A backup explicitly contains custom projects, custom levels, and progress; import shows merge/rename/overwrite conflicts and never overwrites silently. Each entry of the import review has a status: `new`, `identical`, `conflict` (same ID, different content), `builtIn` (only as a copy), or `levelProgram`: a project for a level that already has a program in this profile (the newest project of a level is its program). Its choices are „Vorhandenes behalten“ (Keep existing, the default) and „Vorhandenes ersetzen“ (Replace existing), which removes the current program first. The same program under another project ID counts as `identical`. No exchange of foreign JavaScript functions or dynamic evaluation. Reject unknown JSON format versions with a clear diagnostic. Check database migrations with fixtures and E2E tests. A privacy/data backup notice makes the risks of deleted browser data clear.

## 8. File extensions

- `.pmworld.json` – world
- `.pmlevel.json` – level definition
- `.pmproject.json` – work state
- `.pmpack.json` – ordered collection of levels
- `.pmbackup.json` – local backup including progress

JSON files contain `format` and `schemaVersion`; JSON schemas are in `fixtures/schemas/`. A backup is not a level pack.
