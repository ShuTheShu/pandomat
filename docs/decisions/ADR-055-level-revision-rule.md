# ADR-055: When a level revision increases

**Status:** Accepted (2026-11-25 for custom levels, 2026-11-26 for built-in levels; delegated to the coding agent and approved by the project owner – detailed decision within PD-004); amended by ADR-106 (2026-11-26)  
**Applies to:** Panda Garden v1

## Context
PD-004 binds a completion to a level revision and forbids silently transferring an old completion to a changed level. It did not say which changes count, and when the number increases.

## Decision
- **Success-relevant content** of a level is: test worlds, roles, required flags, criteria, step limits and, since ADR-072, the mode. It is compared canonically (`levelSemantics`). Title, description, difficulty, hints, story, test-world names (ADR-106) and other texts do not count.
- **Custom levels:** if success-relevant content changes after a progress entry exists for the current revision, the revision increases by 1. Without such an entry the revision stays, because nobody has worked on it.
- **Restoring an earlier version** of a custom level (ADR-063) keeps the current revision number; if the restored version differs in its success rules and progress exists, the revision increases by the same rule.
- **Import:** if an imported level replaces an existing one with different rules, its revision is raised above the existing one (PD-004, ADR-066).
- **Built-in levels:** if worlds, goals, step limits or the mode change, the level gets a new revision; learners then see „Neue Version verfügbar – erneut lösen“ (New version available – solve again, PD-004). Pure text and hint changes keep the revision, and a confirmed completion stays – even if it was reached with several actions per rule (ADR-037).

## Alternatives
- **Increase the revision on every change:** produces revision jumps while typing the title and needless "new version" notices.
- **Never increase it automatically:** an old completion would silently transfer to changed success rules (violates PD-004).

## Consequences
- Text-only improvements (task texts, ADR-069; difficulty metadata, ADR-074) never invalidate progress.
- Examples: L24, L23 and L03 went from revision 1 to 2 in the review of ADR-069; L11, L06 and L08 kept theirs.

## Evidence
`src/state/levels.test.ts` (revision rule), `src/core/level-commands.test.ts` (mode is part of the semantics), `src/persistence/database.test.ts` and `import-plan.test.ts` (restore and import).

## History
- Custom-level rule from ADR-031 (2026-11-25), restore and import from ADR-032 (2026-11-25), built-in rule from ADR-037 (2026-11-26). Merged into this record on 2026-11-26.
- 2026-11-26: amended by ADR-106 – test-world names are display text and not part of `levelSemantics`.
