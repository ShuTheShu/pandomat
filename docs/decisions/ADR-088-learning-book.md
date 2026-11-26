# ADR-088: The learning book lists all introductions

**Status:** Accepted (2026-11-26; wish of the project owner, implementation details by the coding agent – implements PD-030)  
**Applies to:** Panda Garden v1

## Context
Wish of the project owner after ADR-047: all introductions together should appear like a book under a menu item of their own.

## Decision
- New menu item **„Lernbuch“** (Learning book, `#/book`), after „Lernen“ (Learn). It lists all introductions, ordered by the chapters of the learning path.
- Every entry shows number, title, „n von m Aufgaben geschafft“ (n of m tasks done) and „gelesen/noch nicht gelesen“ (read/not read yet).
- **Wording:** „Kapitel“ (chapter) stays the word for the chapters of the path, as on the map. The introductions are the entries in them. So „Kapitel“ does not get two meanings.

## Alternatives
- **Introductions in the learning book as „Kapitel 1–28“:** rejected, because the map already uses „Kapitel“ for the path chapters.

## Consequences
- New: `ui/learn/BookPage.tsx`, `lessonBook`, the route `book`, texts `book.*`.
- The main navigation has seven entries.

## Evidence
- `src/state/lessons.test.ts`: learning book, titles.
- E2E `e2e/lessons.spec.ts`: learning book with golden entries.

## History
- Split from ADR-048 on 2026-11-26.
