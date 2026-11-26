# ADR-071: The learning path map is computed from data and drawn as a garden path

**Status:** Accepted (2026-11-26; requirements and feedback of the project owner, implementation details by the coding agent)  
**Applies to:** Panda Garden v1

## Context
- M6.5 brief: the learning path is shown as a path, and levels can be added or removed later without laborious graphics changes.
- Feedback on `1.0.0-rc.1` (2026-11-26): the "path" could look more appealing. Meant is the learning path as a garden map; the trail in the world is called „Pfotenspur“ (paw trail) in the app.

## Decision
- The map is computed entirely from `learn-path.json` (`src/ui/learn/path-layout.ts`); there are no hand-drawn graphics. New levels only change the JSON file.
- Main levels zigzag over two lanes; bonus levels sit on the third lane next to their main level, with a dashed connection. The path continues across chapter boundaries.
- The path is a decorative SVG (`aria-hidden`). Semantically each chapter is an ordered list of links; a link's name comes from its content (WCAG 2.5.3): „Level n: Titel, Status, Schwierigkeit …“ (Level n: title, status, difficulty …).
- **Garden path look** (since 2026-11-26): gravel path with border and stepping stones, walked sections green, stations as round stepping stones, titles on light signs, the panda waiting at the next station, lawn background with deterministic decorative plants on free cells of the side lane only. Details in `ui-and-interactions.md`.
- Since ADR-048 the map also carries book stations for introductions.

## Alternatives
- **Learning path as a hand-drawn map:** nice, but every change to the path would require new graphics (against the brief).
- **Learning path with a drawn background graphic** (2026-11-26): rejected for the same reason.

## Consequences
`path-layout` returns the ends of the path pieces and the decoration spots; the visual baselines of the learning path changed.

## Evidence
- `src/ui/learn/path-layout.test.tsx`: map layout, path ends, decoration only on free cells.
- E2E `e2e/levels.spec.ts`: learning path map with axe.

## History
- Map from ADR-035 (2026-11-26); garden path look from ADR-038 (2026-11-26). Merged into this record on 2026-11-26.
