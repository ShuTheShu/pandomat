# ADR-144: „Das kannst du jetzt“ as an optional recap of a chapter in `learn-path.json`

**Status:** Accepted (2026-12-08; coding agent, on the project owner's decision PD-090). Amends [ADR-035](ADR-035-learning-path-content-and-engagement.md) and [ADR-128](ADR-128-english-locale-and-content-overlays.md).  
**Applies to:** Pandomat v1

## Context
PD-090 shows what a chapter taught in two sentences and an example, in the completion dialog of its last main level and in the Lernbuch. The learning path is data (`learn-path.json`, ADR-035); its texts are translated by overlays that find display texts by key (ADR-128).

## Decision
- **Content.** A chapter has an optional `recap: { text, example }`. `chapterRecapAt(levelId)` (`content/learn-path.ts`, re-exported by `state/learn-path.ts`) returns the chapter and its recap when the level is the last non-optional level of a chapter with a recap.
- **Translation.** `text` is a text key already; `example` counts as text only directly under `recap` (`isText` in `content/localize.ts`), because `example` means other things in `lessons.json`. The English overlay has every recap.
- **UI.** `ChapterRecap` (`ui/learn/ChapterRecap.tsx`, its own `chapter-recap.css`, since the Lernbuch does not load the level styles) is a region named by its heading „Das kannst du jetzt“. `LevelCompleteDialog` shows it below the title, also at the end of a path (`PathFinished`); `BookPage` shows it under a chapter once all of the chapter's main levels are completed.

## Alternatives
- **A page or card on the path map:** one more station to walk past; the dialog appears exactly when the chapter is done.
- **Recaps in `lessons.json`:** lessons belong to levels, a recap to a chapter.
- **A free list of points:** two sentences and one example keep it short and alike across chapters.

## Consequences
- `learn-path.json` and its English overlay, `content/learn-path.ts`, `content/localize.ts`, `state/learn-path.ts`, `LevelCompleteDialog.tsx`, `BookPage.tsx` change; `ChapterRecap.tsx` and `chapter-recap.css` are new.

## Evidence
- `src/state/learn-path.test.ts` (`chapterRecapAt`, sentence length of every recap), `src/content/localize.test.ts`, `src/ui/learn/LevelCompleteDialog.test.tsx`, `src/ui/learn/BookPage.test.tsx`.

## History
- 2026-12-08: written with PD-090.
