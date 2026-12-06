# ADR-121: One suggested station for the start page and the path map; „Zu meinem Panda“

**Status:** Accepted (2026-11-28; coding agent, on the project owner's decision PD-058), amended by ADR-134 (2026-12-06)
**Applies to:** Pandomat v1

## Context
PD-058 adds „Weiterspielen“ (continue playing) to the start page and asks the path map to show the panda's station at once. The map already had a rule for the suggested next station, where the panda waits: the first main level not completed, or its introduction while that is unread and the level not started (ADR-048). It was a private function of `PathMap`. The map is long (63 levels, 36 introductions), and a returning learner landed at chapter 1.

## Decision
- **One rule.** `suggestion(levels, progress)` in `src/ui/learn/suggestion.ts` is the rule of ADR-048, moved out of `PathMap`. It returns the kind (`lesson` or `level`), the level, its number on the main path, its chapter and the station key (`kind:levelId`); undefined once every main level is completed. `hasStarted(progress)` is true once the progress has any entry.
- **Start page.** `ContinueButton` (`src/ui/ContinueButton.tsx`, inside `HomeHero`) links to `levelEntryRoute(level, status)`, so an unread introduction comes first (ADR-046), and says „Weiterspielen: …“ or, before any progress, „Los geht's: …“; without a suggestion it links to the map („Alles geschafft! Zum Lernpfad“).
- **Path map.** `PathMap` marks the station with the same key. `PandaFinder` (`src/ui/learn/PandaFinder.tsx`) scrolls the suggested station to the centre once when the map opens, one animation frame after the app has put the new page at the top (ADR-102), if the station is not fully visible and the learner has started. An `IntersectionObserver` on the station shows the floating button „Zu meinem Panda“ while the station is out of view, with an arrow up or down; the button scrolls to the station and focuses its link without scrolling again. Scrolling is smooth unless „Bewegung reduzieren“ or the system setting asks for reduced motion.
- Nothing new is stored; both places read the progress and lesson stores they already use.

## Alternatives
- **Continue with the level opened last:** needs a new stored value, and can lead back into a level the child left on purpose. The map's suggestion already exists, and the button and the waiting panda then always agree.
- **Prototype 4B, folding finished and later chapters:** not chosen by the owner.
- **Restore the map's scroll position:** another device, a reset or a solved level would put the learner somewhere else; the panda's station is always meaningful. ADR-102 starts every new page at the top; the map then moves on to the panda.

## Consequences
- `suggestedStation` in `PathMap.tsx` is gone; the rule has one place.
- The home page imports the learning path and lesson state (already loaded at start-up).

## Evidence
- `src/ui/ContinueButton.test.tsx` („„Weiterspielen“ (PD-058)“): a new child starts at the first station („Los geht's: Level 1 …“) and a returning child at the next one, with its chapter; „Zu meinem Panda“ on the path map focuses the suggested station.

## History
- 2026-11-28: written with PD-058 (prototype branch `proto/04a-continue-button`).
- 2026-12-06: amended by ADR-134 – the suggestion also names its path and the chapter within it; the start page invites to a path that is not started yet.
