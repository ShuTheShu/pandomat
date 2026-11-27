# ADR-112: Complete rule sets are kept by the editor, not by the engine

**Status:** Accepted (2026-11-27; coding agent, on the project owner's request PD-046)  
**Applies to:** Pandomat v1

## Context
PD-046 asks that every state of a panda program has one rule for every case of its sensors, that „egal“ (any) removes rules, and that adding and removing a sensor never changes what the program does. Until now the editor added rules one by one („Regel … hinzufügen“ (add rule)), selecting a sensor made it „egal“ in every rule (PD-006), and gaps and overlaps were validation results. Saved projects, level start programs, reference automata and imported files may contain gaps or overlaps, and the engine must keep running them exactly as before.

## Decision
- A new pure module `src/core/rule-cases.ts` holds the rule-set operations on the automaton: `completeRules` (a rule without action to `STOP` for every uncovered case), `splitOnSensor` (one rule per answer of a newly selected sensor), `mergeOverlaps` (after removing a sensor; the earlier rule keeps shared cases) and `setRuleCondition` („egal“ takes over cases, an answer copies the rule for the other answers, a changed answer swaps cases). Conditions are treated as cubes over the sensor domains (`sensorDomain`), so „Bambus?“ (bamboo?) with three answers works the same way. The first piece of a split or shrunk rule keeps its id, so locks (ADR-096) and „geändert“ (changed) badges follow the rule. New ids come from the caller.
- The program editor (`src/state/program-editor.ts`) uses these operations for panda programs, never for acceptors: `toggleSensor` splits or merges, `setCondition` calls `setRuleCondition`, and every successful edit runs `completeRules`, unless the completed program would break a lock that the plain edit keeps. `initialProgramEditorState` starts with „Zustand 1“ (state 1) and rule `t1`.
- `addTransition` for a panda program fills an open case (target `STOP` by default) or, when every case has a rule, redirects the first rule without action that leads to `STOP` (a new arrow in the graph); otherwise it is refused with the editor diagnostic `ALL_CASES_HAVE_RULES`.
- The engine, validation (`INCOMPLETE_COVERAGE`, `OVERLAPPING_TRANSITIONS`, `NO_MATCHING_TRANSITION`), file formats and schemas do not change. A loaded program is never completed silently; only an edit does it, and undo takes it back in one step.
- The table and the details panel no longer offer deleting a rule; „Regel … hinzufügen“ is shown only while a state has an open case (`hasMissingCase`).

## Alternatives
- **Complete every program when it is loaded:** rejected; an older project that ran into `NO_MATCHING_TRANSITION` would behave differently without any edit, and locked start programs could break their own locks.
- **Keep „egal“ on adding a sensor and only show missing cases as empty rows:** rejected; it does not give the 1, 2, 4 rules the owner asked for, and the empty rows would be a second kind of rule.
- **Make completeness an engine rule (reject incomplete programs):** rejected; reference automata, fixtures and older files would stop running, and acceptors deliberately allow open cases in help stage 4.
- **Let removing a sensor keep the rule with more content instead of the earlier one:** rejected as harder to predict; "the earlier rule wins" is visible in the table and makes add-then-remove exact.

## Consequences
- Guides (PD-013) no longer have „add rule“ and most „condition“ steps; rule indices follow the split order („ja“ (yes) before „nein“ (no)). All 14 built-in guides were rewritten.
- „Spiegelbild“ (mirror image) allows `addRules`, `removeRules` and `targets` (revision 3), because swapping its sensor creates rules.
- New editor diagnostic `ALL_CASES_HAVE_RULES` (`diagnostics-and-run-status.md` §3a).
- Lessons and the glossary explain the automatic rules and the new meaning of „egal“.

## Evidence
- `src/core/rule-cases.test.ts`: 1, 2, 4 and 6 cases; filling gaps; splitting keeps behaviour; add-then-remove gives back the same program (also with „egal“ set and taken back); merging; „egal“ and swapping; 400 random edits keep every state complete; the 32-rule limit; acceptors untouched.
- `src/state/sandbox.test.ts`, `src/ui/program/TransitionTable.test.tsx`: new programs and states come with their rule; a graph arrow redirects a free rule or is refused; older files show „+ Regel“ only for open cases.
- `src/state/guide-demo.test.ts`: every guide reaches a passed test with the editor commands.

## History
- 2026-11-27: written with PD-046.
- 2026-11-27: built-in start programs no longer have open cases (L03 and L57, revision 4); `src/state/levels.test.ts` checks it.
