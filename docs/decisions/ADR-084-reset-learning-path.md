# ADR-084: Resetting the learning path

**Status:** Accepted (2026-11-26; wish of the project owner, implementation details by the coding agent – implements PD-025; amended by PD-065 on 2026-11-29)  
**Applies to:** Pandomat v1

## Context
The project owner wants to be able to reset the learning path. Until then progress was never deleted.

## Decision
`resetLearningPath()` works in the active profile (ADR-042):
- removes all level projects, i.e. the programs in the levels (via the existing synchronization, including versions);
- empties the progress: new action `progress.reset()`; the synchronization now deletes removed entries with `repository.deleteProgress`;
- discards all level sessions;
- resets „Einführung gesehen“ (Introduction seen, ADR-059); since ADR-044 also the flags `program-help-seen` and `acceptor-help-seen` (ADR-047), since ADR-046 the introduction pages are shown first again, and since PD-065 the flag `guide-bar-intro-seen` (ADR-123, `resetGuideBarIntroSeen`).

Sandbox projects, custom levels and reference solutions stay. *Amended by PD-065:* the profile's settings stay as well – the outfit (`panda-outfit`, PD-042) and „Mehr Hilfe anzeigen“ (`acceptor-more-help`, ADR-081) – and device preferences (`reduce-motion`) are not touched. The UI asks for confirmation first and recommends a backup.

## Alternatives
- **Reset the progress of single levels:** not asked for here and postponed; later implemented as „Level neu beginnen“ (Restart level, ADR-043).

## Consequences
`Repository` has `deleteProgress`. Since PD-065 the texts `reset.removes` and `reset.keeps` name the guide's explanation and the settings that stay.

## Evidence
- `src/state/profiles.test.ts`: resetting deletes progress in the database and keeps sandbox projects.
- E2E `e2e/profiles.spec.ts`: „Lernpfad zurücksetzen“ (Reset learning path), also after a reload.
- `src/state/lessons.test.ts`: both resets show the introduction first again.
- `src/state/learning-path-reset.test.ts` (PD-065): `resetLearningPath()` forgets progress and level programs, shows tour, program helps, introductions and the guide bar's explanation again, and keeps own levels, the outfit, „Mehr Hilfe anzeigen“ and „Bewegung reduzieren“.

## History
- Split from ADR-042 on 2026-11-26.
- 2026-11-29: amended by PD-065 (the guide bar's explanation is reset too; the profile's settings stay).
