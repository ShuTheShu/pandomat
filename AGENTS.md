# AGENTS.md – Rules for coding agents

This file applies to every task in the repository. The app (UI texts and learning content) is German. All documentation, code, comments, test names and commit messages are English.

## Before every implementation

1. Read `README.md`, `BOOTSTRAP_AGENT_PROMPT.md`, `docs/specification/accepted-product-decisions.md`, `docs/specification/game-semantics.md`, `docs/specification/diagnostics-and-run-status.md` and the relevant ADRs.
2. For code: [`docs/development/coding-guidelines.md`](docs/development/coding-guidelines.md) and [`docs/development/glossary.md`](docs/development/glossary.md) are binding.
3. Recognize differences from the reference images: **the text specification beats the images**.
4. Check whether the change affects the v1 scope; extensions require a deliberate product decision.
5. Check existing files, tests and `docs/development/progress.md` first, before creating new structures.

## Architecture and semantics

- `core` and `simulation` are independent of React, PixiJS, Capacitor and React Flow; module boundaries per ADR-019.
- A simulated step is deterministic and atomic. Sensors are read **before** the actions; a rule's actions (0–20) run as **one** step. A level may allow only one action per rule (`maxActionsPerRule`, PD-011).
- The world is toroidal; a bonsai can be pushed, rocks are fixed; blossoms can lie under the panda or a bonsai. In the app the blossom is „Bambus“ (bamboo, PD-041); code, files and these docs keep the name `blossom`.
- No inventory. `placeBlossom` consumes no resources.
- Sensors are selected **per state**, not globally; „Auf Bambus“ and „Bambus?“ never together (PD-033), so at most five of the six sensors.
- Acceptors (PD-012, ADR-040) are restricted automata of the same engine; beds are generated from the word. The level rule „Mit Falle“ / „Ohne Falle“ is defined only in `acceptorRules(trap)`; the stored `stage` is read only through `trapOfStage` (ADR-133) – never query it directly anywhere. Rule views are display only (PD-076).
- Step-by-step guides (PD-013, ADR-041) check the program to see whether a step is done; new controls that a guide points to need a `data-guide`.
- The stop state and error/manual stop/step limit are different outcomes.
- The running debugger uses immutable snapshots, not editable source data.
- The same automaton is checked against all required test worlds of a level.
- Custom levels are created without accounts/roles; built-in levels are read-only and can be duplicated.

## UI and design

- The graphical Mealy editor and the transition table edit **one shared model**.
- On phones the table is the main editor; the graph stays accessible.
- Only the four v1 objects are interactive. Huts, bridges, ponds, lanterns etc. are decoration only.
- Panda in four consistent facing directions; **south with eyes** – in every outfit (PD-042).
- A blossom (bamboo) always has the same logical and rendered size, also when picked up, placed and overlaid.
- Rocks fit into one cell; the bonsai is **in a pot**, not an undefined shrub.
- No Blockly command editor in the first release, even if historical images show one.

## Development and Git

- Work in vertical, runnable milestones M1–M8 (`docs/development/roadmap.md`): first engine + tests, then world/UI, editor, tasks, storage, content and game feel (M6.5), release QA, and Android last (M8, postponed by the project owner).
- Branch, commit and scope rules: `docs/development/coding-guidelines.md` §10.
- Create meaningful `feat:`, `fix:`, `test:`, `docs:`, `chore:` Conventional Commits **during** the actual work.
- Tests with every functional feature; do not hide failures with `skip` or by disabling tests.
- Run the relevant checks before commits; before the final hand-off, document typecheck/lint/tests/web build/E2E as well as the Android build or a transparent blocker.
- Do not commit secrets, generated artifacts, `node_modules`, `dist`, signing keys or third-party unlicensed assets.
- Update `docs/development/progress.md` after every milestone; claim "done" only with verification evidence.

## Documentation

- [`docs/development/documentation.md`](docs/development/documentation.md) is binding: it says which document to update for which change. Documentation is part of the change and goes into the same commit.
- All documentation is English; German UI labels are quoted exactly and glossed on first use.
- One decision per record: product decisions as PD in `accepted-product-decisions.md`, architecture decisions as ADR in `docs/decisions/` (rules in `docs/decisions/README.md`). Superseded records stay and are marked; feedback rounds are not records.
- Architecture changes update `docs/architecture/` and its Mermaid diagrams in the same commit.
- User-visible changes update `docs/user-guide.md` and the "Unreleased" section of `docs/release-notes.md`.
- **Visual changes renew the pictures in the same change** (project owner, 2026-12-03): recapture the documentation screenshots (`pnpm build && pnpm screenshots`, `docs/media/screenshots/`) and, after looking at them, the pixel baselines (`pnpm exec playwright test e2e/visual.spec.ts --update-snapshots`). Never leave pictures that show the old look.
- `python tools/validate_bundle.py` checks ADR numbering, the diagnostic catalog and relative links; do not leave it red.

## Dependencies and licenses

- **Do not choose a new license for our own code.** Observe `docs/legal/project-license.md`.
- For every new runtime/dev/Android dependency, document version, SPDX license, source and notice obligations in Git.
- No paid Pro templates, proprietary or NC dependencies without a documented decision.
- Keep `docs/legal/third-party-licenses.md` and `THIRD_PARTY_NOTICES.md` up to date from the real dependency resolution.
- The licenses named so far are a **preliminary check**, not audited transitive dependencies.

## Quality limits

No dead UI, no sham tests, no condensed errors, no hidden scope creep, no "Android tested" claim without an emulator or device test. Document unresolved details as a decision with a rationale; do not skip them.
