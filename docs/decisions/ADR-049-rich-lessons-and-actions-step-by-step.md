# ADR-049: Every introduction has its own motivating text and figures from the real game graphics

**Status:** Accepted (2026-11-26; wishes of the project owner, implementation details by the coding agent – implements PD-019)  
**Applies to:** Panda Garden v1

## Context
Feedback of the project owner on the introductions:
- The first introduction should be more detailed: the actions needed at the start, and later every further action; and the world itself – we steer a panda, it walks in a garden, there are blossoms.
- The other introductions should not assume too much.
- The first introductions should have small examples too.
- Introductions should not only explain terms but always motivate.

## Decision
### Own text for every introduction
- All 29 introductions have a title, a motivating lead and at least one section in `lessons.json`; the terms are in the sections.
- New is an introduction to L11 („Blüten pflanzen“ – Plant blossoms): it brings no new term, but the new button „Blüte ablegen“ (Place blossom).
- The fallback title „Neu: ‹Begriffe›“ (New: ‹terms›) still exists but is no longer needed by any built-in introduction.
- „Anleitung“ (guide) in the glossary now refers to „Hilfe“ (Help) instead of „Was muss ich jetzt tun?“ (What do I do now?).

### Figures
- A section can have a figure (`figure`):
  - **`objects`:** panda, blossom, rock and bonsai with the real game graphics and one sentence each;
  - **`controls`:** the buttons of direct control as they look below the world, with explanation, including „Fertig“ (Done), „Schritt zurück“ (Step back) and „Neu beginnen“ (Start over);
  - **`facing`:** the panda in the four viewing directions.
- Figures explain only buttons the level offers (ADR-045).

### Content in brief
- **L10 „Willkommen im Garten“ (Welcome to the garden):** garden and things, the first two actions with a mini-world (ADR-090), „Fertig“/„Schritt zurück“/„Neu beginnen“, where the task is and that „Hilfe“ helps.
- **L11 to L14:** placing, turning and viewing direction, pushing a bonsai, the edge. Each with a figure and a mini-world.
- **Later:** sensors to the side and for the bonsai; markers („wie bei Hänsel und Gretel“ – like Hansel and Gretel); counting with states; right-hand rule; beds as words; acceptor and end-of-word rule with operating the table; language, yes-states, empty word, trap, silent no, counterexample, blossom colors, alphabet; the last help stage.

## Alternatives
- **Figures as image files or screenshots:** rejected. They go stale with every change; the real graphics and buttons stay right by themselves.

## Consequences
- New: `ui/learn/LessonFigures.tsx`, the type `LessonFigure`, texts `lesson.figure.*`.
- The path map has 29 book stations (ADR-048).

## Evidence
- `tests/golden/lessons.test.ts`: own text for every introduction; figures only with offered buttons.
- `tests/golden/learn-path.test.ts`: readability of all new texts.
- `src/state/lessons.test.ts`: own titles, including L11.
- E2E `e2e/lessons.spec.ts`: first introduction with garden, buttons and mini-world; 29 book stations.

## History
- Recorded 2026-11-26 as "Rich introductions with figures and mini-worlds, actions step by step".
- Split on 2026-11-26: actions step by step → ADR-045; mini-worlds → ADR-090.
