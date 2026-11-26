# ADR-048: Introductions are book stations on the path map

**Status:** Accepted (2026-11-26; wish of the project owner, implementation details by the coding agent – implements PD-018)  
**Applies to:** Panda Garden v1

## Context
Wish of the project owner after ADR-047: introductions should be stations of their own on the path map, e.g. with a book symbol. One should be able to jump to them directly or skip them there. Until then links to a level led to its unread introduction (ADR-046), and the map showed only levels (ADR-071).

## Decision
- Before every level with an introduction a **book station** lies on the path (`layoutPath(path, lessons)`), also before bonus levels on the side path. It has no number and does not count as a level.
- **Look:** square like a book; unread light, read blue, golden when all its tasks are done (ADR-089).
- **Accessible name:** „Einführung: ‹Titel›, gelesen/noch nicht gelesen“ (Introduction: ‹title›, read/not read yet).
- **The level station** now leads directly into the level, so the introduction can be skipped.
- **Suggested** is the introduction as long as it is unread and its level not started; otherwise, as before, the level.
- „Weiter mit …“ (Continue with …) after a level still leads to the unread introduction first (ADR-046).

## Alternatives
- **Introduction as a branch next to the level:** rejected. The side path belongs to the bonus levels; both would overlap.

## Consequences
- The map had 28 book stations at first and 29 since ADR-049.

## Evidence
- `src/ui/learn/path-layout.test.tsx`: book stations before main and bonus levels, no overlap.
- E2E (all six projects): map with 28 book stations and the first introduction suggested (`levels.spec.ts`); book station, skipping via the level station (`lessons.spec.ts`); keyboard path via the book station (`keyboard-only.spec.ts`).

## History
- Recorded 2026-11-26 as "Introductions on the path map, learning book, program help as a question, „Nochmal allein versuchen“ (Try again alone)", which bundled seven wishes.
- Split on 2026-11-26: trying again alone → ADR-087; program help as a question and help no longer sticky → ADR-047; „Rundgang“ (tour) name → ADR-059; learning book → ADR-088; tasks of an introduction and golden → ADR-089; fallback titles → ADR-046.
