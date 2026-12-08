# ADR-146: Jumps as an edit kind of their own

**Status:** Accepted (2026-12-08; coding agent, on the project owner's decision PD-096). Amends [ADR-096](ADR-096-start-programs-and-edit-locks.md).  
**Applies to:** Pandomat v1

## Context
PD-096 lets a level allow only jumps: in „Entweder – oder“ the learner adds jumps, and must not reach the same words with reading rules or new states. The edit kinds of ADR-096 cannot say this. A jump (PD-079) is a rule without an action that reads nothing, so adding one counted as `addRules`, deleting one as `removeRules` and changing its target as `targets`, exactly like a reading rule.

## Decision
- **New edit kind `jumps`** in `EDIT_KINDS` (`core/types.ts`) and in the `locks.editable` enum of `level-v1.schema.json` (at most 10 kinds).
- **Classification.** `programChanges` (`core/locks.ts`) counts adding, deleting or moving a jump of an acceptor, and changing its target, as `jumps`. Reading rules keep `addRules`, `removeRules` and `targets`. A rule that turns from a jump into a reading rule changes its conditions (`conditions`). Rules of robot programs are never jumps, even without an action. The Python mirror `program_changes` in `tools/validate_bundle.py` does the same.
- **Views.** The rule table offers „— ohne Lesen“ in „+ Regel“ only with `jumps`, and reading symbols only with `addRules`; a jump's target and „✕ Sprung löschen“ need `jumps`. The rule details of the graph follow the same rule. The level editor offers the checkbox „Sprünge“ only for acceptor levels with jumps.

## Alternatives
- **A flag `onlyJumps`:** a second way to say what may change, beside `editable`.
- **Jumps stay `addRules`, reading rules get a new kind:** would change the meaning of every existing lock with `addRules`.

## Consequences
- A level that restricts `editable` and allows jumps must list `jumps` to let learners add them. No built-in level did so before; L79 and L80 now use `editable: ['jumps']`.

## Evidence
- `src/core/locks.test.ts` („jumps (PD-096)“), `python tools/validate_bundle.py` (reference automata of L79 and L80 respect the locks).

## History
- 2026-12-08: written with PD-096.
