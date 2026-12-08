# ADR-145: State table columns in the order of the rule table, and table answers per revision

**Status:** Accepted (2026-12-08; coding agent, on the project owner's decision PD-095). Amends [ADR-138](ADR-138-state-table-task.md).  
**Applies to:** Pandomat v1

## Context
PD-095 puts bamboo first in every state table, as the rule table has done since PD-075. ADR-138 ordered the columns, and with them the rows, by the level's alphabet (`none` first). The row order numbers the learner's saved cells (`r{row}-{symbol}`), so a new order moves old answers to other sets. ADR-138 also assumed that answers are kept per level revision, but the workspace brought them back for every revision.

## Decision
- **One symbol order for tables.** `tableSymbolOrder(alphabet)` in `core/acceptor.ts` puts the kinds of bamboo first and the gap last. `sensorRowOrder` of the rule table (`ui/program/acceptor-labels.ts`) is the same function.
- **The state table uses it.** `stateTable(program, symbols)` orders its columns by `tableSymbolOrder`; `StateTable.alphabet` is that order, and the rows follow it breadth first. Every view (`StateTableCard`, `StateTableView`) iterates over `table.alphabet`, never over the level's alphabet. The Python mirror (`state_table`, `table_columns` in `tools/validate_bundle.py`) does the same.
- **Answers belong to one revision.** The workspace restores and keeps saved answers only while the stored level revision equals the current one, like found runs (PD-079). Levels whose table rows moved get a new revision (L102, L107, L112), so their old cells are dropped instead of shown in the wrong row.

## Alternatives
- **Columns in alphabet order, rules reordered:** changes every acceptor level of paths 2–4 and the owner's sketch of PD-075.
- **Cell ids by set instead of row number:** stable across orders, but a format change of `answers` for one reordering.

## Consequences
- `core/acceptor.ts`, `core/state-table.ts`, `ui/learn/StateTable.tsx`, `ui/program/acceptor-labels.ts`, `state/workspace.ts` and `tools/validate_bundle.py` change. Answers of predict and other levels are dropped as well when their revision rises, which fits ADR-055: a new revision means changed words or questions.

## Evidence
- `src/core/state-table.test.ts` (column order, rows breadth first), `src/ui/learn/StateTable.test.tsx`, `src/state/level-session.test.ts`, `src/state/workspace.test.ts` (answers of a new revision), `e2e/several-runs.spec.ts`, `python tools/validate_bundle.py`.

## History
- 2026-12-08: written with PD-095.
