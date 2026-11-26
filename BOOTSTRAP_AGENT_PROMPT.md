# Complete bootstrap assignment for a coding agent

**Work in this repository, not in a new, empty directory.** It contains the binding specifications, UI references, test cases, data formats and architecture decisions. The goal is to turn the repository from a pure specification state into a fully functional application.

## Role

You are a senior TypeScript/React developer, responsible for architecture and testing, and the UI implementer. You have terminal, file and Git access, and ideally browser and Android emulator access. Read all local documents listed here before making changes.

## Binding documents

- `AGENTS.md` (way of working), `docs/development/coding-guidelines.md`, `docs/development/glossary.md`
- `docs/specification/requirements.md` (full product scope)
- `docs/specification/accepted-product-decisions.md` (decisions)
- `docs/specification/game-semantics.md` (formal rules)
- `docs/specification/diagnostics-and-run-status.md` (error codes, run status)
- `docs/specification/level-and-project-model.md` (persistence/tests)
- `docs/specification/ui-and-interactions.md` (desktop/tablet/smartphone)
- `docs/testing/acceptance-matrix.md`, `fixtures/golden/` (test cases)
- `docs/decisions/` (ADRs)
- `docs/design/` (images and rule hierarchy)
- `docs/legal/`, `docs/development/dependencies.md` (licensing)
- `docs/security-and-recovery.md` (import security, data backup)

## Result

Implement Panda Garden: web/PWA and Android via React/TypeScript + Vite + Capacitor, a PixiJS world, a React Flow Mealy editor, a synchronized table, a deterministic core engine, level and world editors, visible debuggable additional worlds, a local library and progress, file import/export, at least six verified built-in levels, high-quality original graphics and a traceable Git history.

### Functional must-haves

- A panda on a square, toroidally connected grid (at least 3×3) with four facing directions.
- Basic objects cherry blossom (collectible), rock (fixed), bonsai in a pot (pushable one at a time); purely decorative layers kept separate.
- Five actions: `move`, `turnLeft`, `turnRight`, `pickBlossom`, `placeBlossom`.
- Five Boolean sensors: `rockFront`, `rockLeft`, `rockRight`, `bonsaiFront`, `onBlossom` (an alias `potFront` may be documented only in the import format, not as a sixth sensor).
- A freely selectable subset (0 to 5) of active sensors per automaton state; three-valued conditions (`true`/`false`/`any`) and overlap detection.
- Deterministic Mealy automata with exactly one start state and a special stop state; a transition carries an ordered sequence of 0–20 actions, run as one step; a level may allow only one action per rule (PD-011, ADR-091).
- Atomic steps, clear error messages, forward/backward debugger, history, speed, start/pause/stop/reset.
- Graphical editor and transition table consistent; mobile table as the main access.
- Editors for worlds and for levels (a separate, freely accessible mode), including task checking and several debuggable test worlds.
- All built-in levels have machine-readable reference automata; CI runs the same automata unchanged against all required worlds.
- Local IndexedDB projects and revision-bound learning progress; backup and conflict-aware restore.
- Complete German, localizability prepared, keyboard/touch and accessibility taken into account.
- No account, backend, telemetry, Blockly, inventory, gates, pressure plates, portals or legacy Kara import.

### Visuals

Read `docs/design/visual-guidelines.md`. Create real game-ready sprites; the image sheets in `docs/design/references/` are inspirational concept images whose sizes, directions, texts and even logic are partly wrong. **The game and graphics rules are binding, not the image content.** Blossoms always have the same size, also when a bonsai or the panda occupies the cell, and when picked up or placed; the panda has eyes when facing south; rocks are clearly smaller than a grid cell.

### Tech and license check

Installation plan: `bootstrap/dependencies.json` and `bootstrap/commands.md`. At installation time, verify stable, compatible versions; generate the lockfile and real license inventories. No unknown restricted packages without a decision. The license for our **own** code is open: do not create a root `LICENSE`.

### Milestones

The numbering M0–M8 in [`docs/development/roadmap.md`](docs/development/roadmap.md) is binding:

1. **M1** Working environment, real package management, build scripts, license inventory, architecture tests, i18n skeleton; core world rules with engine golden tests.
2. **M2** Automaton model, validation, headless simulation, history and level checker with automaton golden tests and at least 90 % branch/statement coverage.
3. **M3** Grid renderer and world editor with original, consistent graphics, visual regression.
4. **M4** Mealy editor + table, synchronization, undo/redo, debugger UI and responsive navigation.
5. **M5** Level system with visible test worlds, reference solutions, level editing, local progress and onboarding.
6. **M6** Storage, exchange formats, backups, PWA/offline and accessibility audit.
   **M6.5** Content and game feel: learning path as a map, 32 levels from difficulty 0, hints, glossary, child-friendly feedback (ADR-035).
7. **M7** CI, documentation and final hardening of the web/PWA version.
8. **M8** Android/emulator – postponed by the project owner on 2026-11-25.

After every milestone: run the checks, update the progress, add the relevant ADR, create a meaningful Git commit. No artificially backdated or simulated history.

### Definition of done

`docs/specification/acceptance-criteria.md` and `docs/testing/acceptance-matrix.md` apply in full. Demonstrably successful main flows on the web and on the Android emulator. Name unverified parts honestly instead of presenting them as done.

### Final report

Report all version numbers actually used, exact start/build/test commands, paths of runnable artifacts, Android build/emulator results, E2E results, coverage, license warnings, an overview of Git commits and open limitations.

**Start now with the preflight of the provided files and the implementation; do not deliver just a plan.**
