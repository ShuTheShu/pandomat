# Milestone plan for the coding agent

**Binding numbering M0–M8** (M8 since 2026-11-25, M6.5 since 2026-11-26, see below). `BOOTSTRAP_AGENT_PROMPT.md` and `progress.md` use the same numbers. Order according to `AGENTS.md`: first engine and tests, then world/UI, editor, tasks, storage, Android.

**M0 Spec repo (this state):** ADRs, fixtures, UI images, plan, no app.

**M1 Toolchain & core:** install and pin compatible dependencies, lockfile, real scripts (`dev`, `build`, `typecheck`, `lint`, `test`, `test:e2e`), license inventory and license check (ADR-027), module boundaries as a lint and architecture test (ADR-019), i18n scaffold (ADR-023) from the start. Engine data types, torus/objects/actions/sensors, canonical serialization (ADR-020), golden tests from `fixtures/golden/engine-cases.json`. Commits such as `chore: initialize web tooling`, `feat(core): add deterministic garden rules`, `test(core): cover toroidal interactions`.

**M2 Automata & headless simulation:** automaton model, validation and diagnostics (`docs/specification/diagnostics-and-run-status.md`), runner with status model and step limit (PD-005), history (ADR-028), level checker, golden tests from `fixtures/golden/automaton-cases.json`, headless reference run of all seed levels, at least 90% statement/branch coverage in `core` and `simulation`. Commits `feat(automata): …`, `feat(sim): …`, `test(sim): …`.

**M3 World & graphics:** PixiJS with own production-ready sprites, world editor, 20×20, overlay/blossom size, four directions, visual regression.

**M4 Program editor & debugger:** React Flow, table, shared model, undo/redo (ADR-022), debugger UI on snapshots, navigation (ADR-024) including the phone layout; browser E2E.

**M5 Tasks & level editor:** at least six built-in levels according to PD-008 with reference automata, open additional worlds, result overview and debug entry, reference CI including a negative test, progress model, onboarding (PD-009).

**M6 Storage, PWA & polish (done 2026-11-26, open items in progress.md):** IndexedDB repositories, import/export (ADR-025), backup conflicts, migrations, PWA offline and update strategy (ADR-026), accessibility audit (PD-010), graphics consistency. In addition, the project owner's feedback on M5 (2026-11-25): clearly visible hints, clear passed feedback, test worlds as compact tabs, „Diese Welt testen“ (test this world) as an animated run with adjustable speed before „Alle Welten testen“ (test all worlds), panda animations and revised panda graphics, non-overlapping edge labels in the graph.

**M6.5 Content and game feel (inserted by the project owner on 2026-11-26, ADR-035):** learning path as a data-driven garden map with chapters and puzzle branches, 32 built-in levels (difficulty 0–5, including direct levels without an automaton), graded hints and a panda sentence for every level, an in-app glossary of technical terms, child-friendly feedback, paw trail, blossom confetti. No rewards (PD-009), no sounds yet. Since then the learning path has grown to 53 levels in 10 chapters (acceptors PD-012, guides PD-013, one-action chapter PD-032).

**M7 Release QA (web) (done 2026-11-26, release candidate 1.0.0-rc.1, report `docs/development/release-report-web.md`):** CI workflows, version-exact third-party licenses, documentation, and final report for the web/PWA version.

**M8 Android (postponed):** Capacitor Android in Git, `assembleDebug`, emulator smoke test, Android licenses, and platform adapters (share menu, app pause). Postponed by the project owner on 2026-11-25; until then, no statement about Android counts as verified. The Android-related acceptance cases (e.g., "E2E web/Android", emulator test of the definition of done) stay open until M8 is implemented.

After every milestone: run the checks, status in `progress.md`, a new ADR if needed, real domain Git commits, no artificial commit split after the fact. The implementation must not stop at static mockups. Cross-cutting topics (i18n keys, accessibility, license documentation) apply to all new code from M1 on, not only in the polish milestone.
