# ADR-106: Test-world names are not part of the level semantics

**Status:** Accepted (2026-11-26; delegated to the coding agent by the project owner, PD-038)  
**Applies to:** Panda Garden v1

## Context
PD-038 renames „Welt“ (world) to „Garten“ (garden) everywhere in the app, including the names of the test worlds of the built-in levels („Hauptwelt“ → „Hauptgarten“ (main garden), „Testwelt 2“ → „Testgarten 2“ (test garden 2)). `levelSemantics` (ADR-055) compared the whole test case, its `name` included. A rename would therefore count as a change of the success rules: every built-in level would need a new revision, and every learner would see „Neue Version verfügbar – erneut lösen“ (new version available – solve again) for levels whose worlds, goals and limits did not change. Custom levels would get a new revision for a renamed test world in the level editor, too.

A test-world name is display text, like the title, which is already excluded. Nothing that decides success refers to it: questions of predict levels, the results of „Alle Gärten testen“ (test all gardens), progress records and reference solutions use the test case's `id`.

## Decision
- `levelSemantics(level)` in `src/core/level-commands.ts` blanks the `name` of every test case before the canonical comparison. Everything else of a test case (id, role, required flag, world, criteria, step limit, visibility) still belongs to the semantics.
- Renaming a test world therefore never raises a revision: not for custom levels in the level editor or on restore and import (ADR-055), and not for built-in levels.
- The PD-038 rename of the built-in levels keeps every revision.

## Alternatives
- **Keep the name in the semantics and bump every built-in level:** rejected; all learners would have to solve almost every level again although nothing about success changed (against the intent of PD-004 and ADR-055).
- **Keep the old names „Hauptwelt“ and „Testwelt N“ in the built-in levels:** rejected; the owner decision is „Garten“ everywhere, and the names are shown on the test tabs, the „… testen“ (test …) button and the result banner.
- **Exclude the whole test-case display data later together with new fields:** rejected as speculative; the name is the only display text a test case has today.

## Consequences
- ADR-055's list of success-relevant content is read without the test-world name.
- Test-world ids stay stable; content that renames a world must not change its id.
- No file-format change; `tools/validate_bundle.py` has no semantics comparison and needs no change. No golden fixture, reference solution or test depends on a test-world name.

## Evidence
- `src/core/level-commands.test.ts` („semantics change with worlds and criteria, not with texts“: renaming a test world keeps the semantics, adding one changes it).
- `src/state/levels.test.ts` (revision rule: renaming a test world after progress exists keeps revision 1).
- `tests/golden/reference-levels.test.ts` and `tools/validate_bundle.py` find every reference by `(levelId, revision)` after the rename.

## History
- 2026-11-26: recorded with PD-038 (tester feedback #1, „Welt“ becomes „Garten“).
