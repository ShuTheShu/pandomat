# ADR-091: Action sequences in a rule; one action per rule as a level rule

**Status:** Accepted (2026-11-26; decision of the project owner, implementation details by the coding agent; implements PD-011 and PD-032, supersedes ADR-037)  
**Applies to:** Panda Garden v1

## Context
ADR-037 limited every rule to one action. The project owner reversed this on 2026-11-26: "Wir lassen doch mehrere Aktionen pro Regel zu (wie in Kara). Allerdings sollte es vor den DEA's ein paar Aufgaben geben, bei denen das nicht mehr erlaubt ist." (We do allow several actions per rule after all, as in Kara. But before the DFAs there should be a few tasks where this is not allowed.) Learners should see that automata with one action per transition are as powerful as automata with action sequences. The review of the same day had also shown that one action per rule turned simple tasks into long state chains (for example 5 states for „Kehrtwende“, 8 for „Um den Felsen herum“, 10 for „Garten bepflanzen“).

## Decision
- **Action sequences:** a rule holds 0–20 actions (`LIMITS.actionsPerTransitionMax = 20`, schema `maxItems: 20`). They run in order and atomically as one step (ADR-007): if one action fails, the whole transition is discarded and the run ends with the error. Sensors are read once before the first action.
- **Level rule:** a program level may set the optional top-level field `maxActionsPerRule` (integer 1–20, schema version 1 as in ADR-073). Validation then reports longer rules as the error `MULTIPLE_ACTIONS` (params `count`, `max`); the program does not start in that level. The field belongs to the level semantics (revision rule, ADR-055) and is removed when a level becomes a direct-control or acceptor level.
- **One validation path:** `validateAutomaton(automaton, acceptorContext, programRules)`; `programRulesOf(level)` derives the rules. Runs (`RunConfig.rules`), the level checker and the program editor (`rules`) apply the rules of their level; the sandbox has none.
- **Editing:** table and graph details show one choice per action and an empty choice that adds the next one („keine Aktion“ while the rule is empty, then „+ weitere Aktion“); „– entfernen –“ removes an action. *Amended by ADR-103 (2026-11-26): „+ weitere Aktion“ is a button that opens action buttons, every tap appends one action; the actions stand top to bottom.* Command `setActionAt(automaton, rule, index, action)`. Where the level allows one action, the add choice is hidden; longer rules show the error and „In Einzelschritte aufteilen“ (`splitActions`, unchanged from ADR-037).
- **Guides and lessons:** guide targets and checks of kind `action` take an optional `index` (position in the sequence; key `action-<state>-<rule>-<index>`). Lesson examples may set `maxActionsPerRule` to show the split.
- **Content:** reference solutions of program levels use action sequences (helper states without sensors merged into the rule before them). The chapter „Eine Aktion pro Regel“ (PD-032) uses the former one-action chains as references. The reference of a custom direct-control level packs up to 20 steered actions per state (`actionSequenceAutomaton`); the built-in direct-control references (L10–L14) stay chains with one action per rule, which is equally valid.

## Alternatives
- **Keep one action per rule everywhere (ADR-037):** rejected by the project owner; programs became long chains and the step to action sequences of Kara-like environments was lost.
- **Allow sequences everywhere without a level rule:** rejected; the learning path needs levels that make the equivalence visible before the acceptors, where each rule reads one symbol.
- **A global setting instead of a level field:** rejected; whether one action is required is part of the task and must travel with the level file.

## Consequences
- Golden case `VAL-MULTIPLE-ACTIONS` now expects no error; new `VAL-ONE-ACTION-PER-RULE` with `rules: { maxActionsPerRule: 1 }` (both adapters pass the rules).
- The guide steps of L15, L16 and the tutorial L47 build one rule with several actions; texts, hints and difficulties were adjusted (ADR-074).
- Programs written under ADR-037 stay valid.

## Evidence
- `src/core/automaton-commands.test.ts` (sequence editing, format limit, split under the level rule), `src/core/level-commands.test.ts` (level field), `src/ui/program/TransitionTable.test.tsx`, `src/state/sandbox.test.ts`.
- `tests/golden/automaton-cases.test.ts`, `tests/golden/reference-levels.test.ts` (53 levels), `tests/golden/level-guides.test.ts`, `tests/golden/lessons.test.ts`, `python tools/validate_bundle.py`.
- E2E: `e2e/acceptors.spec.ts` (tutorial L47 with „+ weitere Aktion“), `e2e/lessons.spec.ts` (sequence and split examples).

## History
- 2026-11-26: recorded; supersedes ADR-037.
- 2026-11-26: editing bullet amended by ADR-103 (adding actions with buttons, tester feedback #7).
