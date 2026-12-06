# ADR-133: Three rule views in a profile store, and the level rule „Mit Falle“ / „Ohne Falle“

**Status:** Accepted (2026-12-06; project owner, PD-076; implementation details by the coding agent). Supersedes [ADR-081](ADR-081-acceptor-help-stages.md), amends [ADR-132](ADR-132-acceptor-rule-views.md).  
**Applies to:** Pandomat v1

## Context
Four help stages (ADR-081) decided per level both how acceptor rules are written and what an incomplete acceptor means. PD-076 splits the two: three views that the learner chooses above the table („Mit Sensoren“, „Mit Zeichen“, „Kurz“), and one rule per level, „Mit Falle“ (with a trap) or „Ohne Falle“ (without a trap). Concept: [`docs/concepts/acceptor-views.md`](../concepts/acceptor-views.md).

## Decision
- **Level rule, one definition.** `acceptorRules(trap)` in `core/acceptor.ts` is the only definition of what a rule means; `AcceptorContext` is `{ alphabet, trap }`. Engine, checker, equivalence, diagnostics and UI ask only this function:

  | `trap` | Name | `endOfWord` | `missingRule` | `completeToFinish` |
  |---|---|---|---|---|
  | `required` | „Mit Falle“ | `decide` | `error` | yes |
  | `optional` | „Ohne Falle“ | `defaultReject` | `reject` | no |

- **The stored field stays `stage`.** Levels, packs, projects, schemas, fixtures and `tools/validate_bundle.py` keep `acceptor.stage` with its four values; there is no format change and no migration. `trapOfStage(stage)` reads it (`classic` → `optional`, every other stage → `required`), `stageOfTrap(trap)` writes it (`optional` → `classic`, `required` → `explicit`). These two functions are the only places that know a stage. So the former stage-3 levels (L37, L62, L38, L43) become „Mit Falle“, and no completion is invalidated (ADR-055 revisions unchanged).
- **Views are display only.** `state/rule-views.ts` holds `RULE_VIEWS = ['sensors', 'symbols', 'short']` and a vanilla store per profile: `chosen` (`acceptor-view`), `hidden` (`acceptor-views-hidden`), `tried` (`acceptor-views-tried`) and `later` (`acceptor-views-later`). The legacy flag `acceptor-short-rules` (PD-073) is read once: it makes „Kurz“ chosen and tried. `hide` refuses the last visible view.
- **What a level shows.** `ruleViewsAt(levelId)` (`state/learn-path.ts`) lists the views of a level: on the path from the entry whose concepts introduce them (`ansicht-mit-zeichen` at L34, `kurze-schreibweise` at L36), off the path all three. `shownViews(state, available)` drops hidden views (if none is left, the newest offered one stays: a level always shows its rules), picks `current` (the chosen view if shown, else the first), and marks `fresh` views („neu“: shown, not current, not „Mit Sensoren“, not tried) and the one `invitation`. With fewer than two views there is no switch.
- **One table component, three layouts.** `AcceptorTable` lists the rules in `sensorRowOrder` (bamboo first, the gap, the end of the word) in every view: `AcceptorSensorRows` („Mit Sensoren“, always with „Vorwärts“), `AcceptorRuleRows` („Mit Zeichen“, no action column) and the cards („Kurz“). `acceptorView(context, layout)` gives `showSensors`, `noOption` (`missingRule === 'reject'`) and `openAllowed` (`endOfWord === 'decide'`).
- **„Nein“ is the missing transition.** Under „Ohne Falle“ the next-state list ends with a disabled separator and „✕ Nein (sofort)“ (value `''`); choosing it removes the transition, and a missing transition says „Nein“. An undecided end of word shows „Ende: Nein“. Under „Mit Falle“ `''` is „– fehlt noch“ and an open end „? noch offen“. The model, hashes and the equivalence check do not change.
- **Graph.** A node of type `no` (`#no`, not draggable) right of all states, at the mean height of the states whose rules say „Nein“, with one edge `#no:<stateId>` per such state (class `is-no-edge`, label = its symbols); a click selects the state. Every state shows its end of the word; a Ja-state has the double border.
- **Debugger.** A run that ends with `haltReason: 'noRule'` says „In „…“ bei „…“: Regel sagt Nein. Das Wort gehört nicht dazu, der Rest wird nicht mehr gelesen.“

## Alternatives
- **A new field `acceptor.trap` with migration** (concept §6): every format, schema, fixture and the Python validator would change for a two-valued choice that the stored stage already carries.
- **Keep four stages and add a view switch:** the stages would still mix display and meaning; switching the view must never solve a level.
- **Choose the view in the settings only** (PD-073): the owner wants it chosen in the level.
- **„Nein“ as a real state in the model:** it would change hashes and the equivalence check, and the learner could give it rules.

## Consequences
- Removed: `state/acceptor-help.ts`, „Mehr Hilfe anzeigen“, the standard choice and „Als Standard verwenden“, `StageIntro` (now `AcceptorNews`, „Neu in diesem Level“ for a new view or a changed level rule), the checkbox „Ja-Zustand“, the select „Hilfestufe“ in the level editor and the sandbox (now „Nein sagen: Mit Falle | Ohne Falle“).
- `hasAcceptorNews(levelId)` (`state/lessons.ts`) replaces the stage comparison of ADR-046.
- Lesson figures: `sensorsToSymbol` (L34), `ruleLayouts` (L36), `noInsteadOfTrap` (L39).
- Tests: `core/acceptor` and golden cases with `trapOfStage`, `state/rule-views.test.ts`, `learn-path.test.ts`, `AcceptorTable.test.tsx`, `ProgramPane.test.tsx`, `ProgramGraph.test.tsx`, `SettingsPage.test.tsx`, `AcceptorNews.test.tsx`, `LessonFigures.test.tsx`, `e2e/acceptors.spec.ts` in every browser project.

## Evidence
`pnpm check`, `pnpm test:coverage`, `python tools/validate_bundle.py` and the E2E suite on 2026-12-06.

## History
- 2026-12-06: written with PD-076 from the concept `acceptor-views.md` and its mock-up.
- 2026-12-06: amended by [ADR-135](ADR-135-nondeterministic-acceptors.md) (PD-079): `acceptorRules(trap, nondeterminism?)` also defines several next states and jumps, always „Ohne Falle“; `rulesOf(context)` reads it for a context.
