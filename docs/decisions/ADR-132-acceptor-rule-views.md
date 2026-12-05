# ADR-132: Acceptor rules in two views, chosen in the acceptor help store

**Status:** Accepted (2026-12-05; project owner, PD-073)  
**Applies to:** Pandomat v1

## Context
Testers without a computing background found the first acceptor rules confusing: until chapter 9 every program is a table with one row per rule („Regel“, the sensor values, „Aktion“, „Folgezustand“), while the acceptor table (ADR-040) shows one card per state with „bei Bambus → weiter mit …“. The project owner decided (PD-073) to keep the familiar rows as the standard, to offer the cards as „Kurz“ (short) from „Das erste Zeichen“ on, and to make the standard a setting that can also be chosen right above the table („Als Standard verwenden“).

## Decision
- **Display only.** The view is never part of a program, project or level and never changes a run, a hash or a result. Both views edit the one shared model through the same controls (`SymbolTargetSelect`, `EndOfWordControl`), so table and graph stay one model (AGENTS.md).
- **Store.** `state/acceptor-help.ts` keeps `standardLayout` (`'long' | 'short'`, profile flag `acceptor-short-rules`, unset = `long`) and `layout` (the view shown now, not stored). `showLayout` changes only `layout`; `setStandardLayout` (settings page, „Als Standard verwenden“) writes the flag and shows that view. A new store (new page load, profile switch) starts with the standard.
- **Help stages stay the only source of scaffolding.** `layout` decides the arrangement only; whether „Vorwärts“ (the „Aktion“ column), the end-of-word rule or the silent „Nein“ appear still comes from `acceptorView(context, moreHelp)` and so from `acceptorRules(stage)` (PD-012).
- **„Ausführlich“** (`AcceptorRuleRows` in `AcceptorTable.tsx`): per state the fixed sensor („Sensor: „Zeichen“ – steht fest“) and a `rules-table` with one row per symbol of the alphabet („Regel 1“, …), the locked action tile „Vorwärts“ where the stage shows it, the next state by its name, and a last row „Wortende“ with the end-of-word control. On phones the action keeps its icons; its word is visually hidden.
- **Where the switch is offered.** `ProgramPane` shows „Regeln anzeigen: Ausführlich | Kurz“ above the acceptor table when its prop `ruleViews` is true (default). `LevelPage` passes `ruleViewsAvailableAt(levelId)` (`state/learn-path.ts`): true from the path entry whose concepts contain `kurze-schreibweise` (L34) on, and for every level off the path. Before it the rules are always „Ausführlich“, whatever the standard.

## Alternatives
- **Cards only, explained better** (the state before): the testers' confusion came from the form itself, not from missing words.
- **Rows only:** wastes space for larger alphabets and later help stages, where the cards are the compact classic DFA table.
- **The view as a field of the level or of the help stage** (`acceptorRules`): would make a display choice part of the content and of the help stage definition; learners could not choose.
- **A device preference** (like the garden style, ADR-130): the view is a learning preference of a person, like „Mehr Hilfe anzeigen“, so it belongs to the profile.
- **Gating by help stage instead of by the path:** the stage of L34 equals the stage before it; the path concept marks the level that introduces the switch, like sensors (ADR-045).

## Consequences
- New texts `acceptor.layout.*` and `settings.rules*`; the glossary term „Kurze Schreibweise“ (`kurze-schreibweise`) is introduced in L34 with a lesson figure `ruleLayouts`.
- Tests: `state/acceptor-help.test.ts` (standard, switch, persistence), `AcceptorTable.test.tsx` (rows, same model, missing rule), `ProgramPane.test.tsx` (switch, „Als Standard verwenden“, gating), `SettingsPage.test.tsx`, `LessonFigures.test.tsx`, `state/learn-path.test.ts`, `e2e/acceptors.spec.ts` (both views in every browser project, axe).
- The graph and its detail panel are unchanged.

## Evidence
`pnpm test`, `pnpm exec playwright test e2e/acceptors.spec.ts` (all projects) on 2026-12-05.

## History
- 2026-12-05: written with PD-073 after tester feedback on chapter 9.
