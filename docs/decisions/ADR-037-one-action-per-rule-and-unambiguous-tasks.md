# ADR-037: At most one action per rule

**Status:** Superseded by [ADR-091](ADR-091-action-sequences-and-one-action-level-rule.md) (2026-11-26). Originally accepted 2026-11-26 (requirement of the project owner, implementation details by the coding agent; extended ADR-003, ADR-007 and ADR-035, introduced PD-011).

> The project owner reversed the general rule the same day: rules hold action sequences again; one action per rule is now a rule a level can set (`maxActionsPerRule`). The split command and the diagnostic `MULTIPLE_ACTIONS` described below remain in use for such levels.  
**Applies to:** Panda Garden v1

## Context
Feedback of the project owner on the release candidate `1.0.0-rc.1`: „Es wäre interessanter, wenn an jeder Kante nur genau eine Aktion stehen kann. Das entschlackt auch die UI.“ (It would be more interesting if each edge could carry exactly one action. That also slims down the UI.) Details were left to the coding agent („triff sinnvolle Entscheidungen“ – make sensible decisions).

## Decision
- A rule (transition) has **at most one action**. "No action" stays allowed. Without it, every rule to `STOP` would need an action, and levels with the goal `pandaFacing` would become needlessly hard.
- This fits the Mealy model: every transition emits one output symbol. Several actions in a row now need a **chain of states**. Children thus learn early that states record the progress of a task.
- The file format stays unchanged, including the schema version (`actions` is still a list):
  - format limit `actionsPerTransitionFileMax` = 20, checked in the schema and phase 1;
  - older projects, level solutions and backups can therefore still be imported and opened.
- Validation reports more than one action as the **error** `MULTIPLE_ACTIONS` (phase 2). Such a program does not start.
- The editor shows the actions of such a rule and offers **„In Einzelschritte aufteilen“** (Split into single steps, `splitActions`):
  - the rule keeps its condition and its first action;
  - every further action gets a helper state without sensors with an unconditional rule; the last one leads to the original target;
  - helper states are named „‹Zustand› · Schritt n“ (‹state› · step n) and sit in the graph between source and target;
  - the split can be undone;
  - difference to the old behavior: every action is now a step of its own. If a later action fails, the earlier steps stay.
- Table and the graph's detail panel have **one select field** („keine Aktion“ (no action) or one of the five actions) instead of the action list with reordering. Graph edges still show "condition → action".
- The engine (`applyActions`, ADR-007) stays unchanged. A step is still atomic; it now consists of at most one action.
- **Direct-control levels:** the steered action sequence becomes an automaton with one state per action (`actionSequenceAutomaton`, ADR-072).

## Alternatives
- **Exactly one action (without "no action"):** closer to "exactly one action per edge". Rejected: halting rules and state changes without movement would have to perform an artificial action and would distort goals like `pandaFacing`.
- **Schema with `maxItems: 1` and a migration that splits on import:** rejected. A silent restructuring contradicts "no automatic restructuring" (`game-semantics.md` §5). Also hashes and step counts would change without the learners doing anything. The visible one-click split is traceable and can be undone.
- **Field `action` instead of `actions[]`:** rejected, because the format would need a new schema version with migration, without any functional gain.

## Consequences
- `LIMITS.actionsPerTransitionMax` = 1, new `actionsPerTransitionFileMax` = 20 (schema).
- New diagnostic code `MULTIPLE_ACTIONS` with i18n texts.
- New editor commands: `setAction`, `splitActions`. Removed: `appendAction`, `removeAction`, `moveAction`.
- Golden cases with several actions in `automaton-cases.json` adjusted:
  - `RUN-NO-RESENSE` is now `RUN-SENSE-EACH-STEP`;
  - `RUN-ACTION-ERROR-ROLLBACK` discards only the failing step;
  - new: `VAL-MULTIPLE-ACTIONS`.
- `engine-cases.json` still checks the atomic action sequence of the engine API (`applyActions`).
- Programs in learn projects with several actions show the error and the split button.
- Because of PD-011, the texts and hints of L15, L16, L17, L20, L21, L22, L07, L23, L24, L27, L29 and L31, the glossary (action sequence, rule) and the introduction of chapter 7 were rewritten. All reference automata now have at most one action per rule and pass with the real engine.

## Evidence
- `src/core/automaton-commands.test.ts`: single action, splitting, state limit, property test.
- `src/state/sandbox.test.ts`: splitting in the store with undo.
- `tests/golden/automaton-cases.test.ts` with `VAL-MULTIPLE-ACTIONS`.
- `tests/golden/reference-levels.test.ts`: all 32 reference automata.
- `python tools/validate_bundle.py`.
- E2E tests with the select field „Aktion von Regel n“ (Action of rule n).

## History
- Recorded 2026-11-26 as "One action per rule and unambiguous tasks".
- Split on 2026-11-26: review of all levels for unambiguous tasks → ADR-069; revision rule for built-in levels → ADR-055.
- Superseded by ADR-091 on 2026-11-26.
