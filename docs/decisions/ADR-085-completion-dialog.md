# ADR-085: Dialog „Super, geschafft!“ (Great, done!) after completing a built-in level

**Status:** Accepted (2026-11-26; notes of the project owner from a test with a child, implementation details by the coding agent – implements PD-026; amended by ADR-102 on 2026-11-26); amended by ADR-126 (2026-11-28)  
**Applies to:** Pandomat v1

## Context
In a test with a child, the tester overlooked the button to the next level after solving one.

## Decision
- If a built-in level is completed during the visit, a modal dialog (`<dialog>`, `LevelCompleteDialog`) opens after 0.9 s. *Amended by ADR-126:* a non-modal panel that waits for the panda's last animation.
- It offers prominently „Weiter mit ‹nächstes Level›“ (Continue with ‹next level›), otherwise „Zur Levelübersicht“ (To the level overview), and „Hier bleiben“ (Stay here). Focus is on „Weiter“.
- A level already completed does not celebrate again when reopened.
- Custom levels show no dialog, because authors keep working there.
- The summary below the world stays unchanged.
- Every level gets its own workspace (React key with the level ID), so dialog, help and demo start fresh in every level.
- Since ADR-087 the dialog also encourages trying again alone after much help; „Weiter mit …“ leads to an unread introduction first (ADR-046).
- *Amended by ADR-102:* order „Weiter mit …“ (labeled „Hauptweg“ when a bonus level branches off), the optional box „Abzweigung zum Knobeln“, the optional „Nochmal allein versuchen“, „Hier bleiben“.

## Alternatives
- **Completion as a notice bar instead of a dialog:** rejected. Another bar can be overlooked just as easily.

## Consequences
- New: `ui/learn/LevelCompleteDialog.tsx`, texts `learn.completeDialog.*`.
- E2E tests close the dialog with „Hier bleiben“ (`stayAfterCompletion`) after completing a built-in level when they keep clicking on the same page.

## Evidence
E2E `e2e/tester-feedback.spec.ts`.

## History
- Split from ADR-045 on 2026-11-26.
- **2026-11-26 (ADR-102):** main path first; branching bonus levels and trying again alone follow as optional offers (tester feedback #15, #21).
- 2026-11-28: amended by ADR-126 (PD-063): a non-modal panel beside the world (a bottom bar on phones), opened after the last step's animation and a pause of 600 ms, at once with reduced motion; with the happy panda and the progress on the path.
