# ADR-045: Sensors and actions are introduced step by step along the learning path

**Status:** Accepted (2026-11-26, extended 2026-11-26; notes of the project owner from a test with a child and later wishes of the owner, implementation details by the coding agent – implements PD-015)  
**Applies to:** Panda Garden v1

## Context
- Notes from a test with a child (2026-11-26): the sensors confuse at the beginning. They should be hidden in the first levels and then introduced one after another.
- Later wish of the owner (2026-11-26): in the first mission one does not need turning: „Was noch nicht da ist, verwirrt nicht.“ (What isn't there yet doesn't confuse.)

## Decision
### Sensors
- Every sensor gets a glossary term with the field `sensor`, e.g. `sensor-felsen-vorne`.
- The station of the learning path that first needs the sensor introduces it in `concepts`, so it appears among the level's new terms:

  | Level | New sensor |
  |---|---|
  | L48 | „Felsen vorne“ (Rock ahead) |
  | L02 | „Auf Blüte“ (On blossom) |
  | L20 | „Bonsai vorne“ (Bonsai ahead) |
  | L07 | „Felsen links“ (Rock left) |
  | L09 | „Felsen rechts“ (Rock right) |
  | L42 | „Blüte?“ (Blossom?) |

- `sensorsAvailableAt(levelId)` (`state/learn-path.ts`) collects the sensors of all stations up to this level. The program editor receives them as `availableSensors`; the sensor selection shows only these.
- Without a sensor the selection is missing entirely: this concerns L04 to L16.
- A sensor already used by a state stays visible, so older programs can still be edited.
- Custom levels, copies and the sandbox offer all sensors.
- The rule "„Blüte?“ only with white blossoms" (PD-023) applies in addition.

### Actions
- `learn-path.json` introduces actions (`actions`): L10 „Vorwärts“ (Forward) and „Blüte aufheben“ (Pick up blossom); L11 „Blüte ablegen“ (Place blossom); L12 „Links drehen“ (Turn left) and „Rechts drehen“ (Turn right).
- `actionsAvailableAt(levelId)` collects them. Once all five are introduced, all are offered.
- Direct control shows only the offered buttons. Program levels (from L04) offer all actions anyway.
- Levels outside the path offer all actions.

## Alternatives
- **Fix sensors per level in the level format:** rejected. A new schema entry would be needed; the introduction is a matter of the learning path, and the path already introduces terms.
- **All actions from the start, only explained:** rejected by the project owner.

## Consequences
- New: `sensorsAvailableAt`, `actionsAvailableAt`, glossary terms for the six sensors.
- `DirectPlay` gets `actions` and exports `ACTION_ICONS`.
- Introduction pages explain only buttons the level offers (ADR-049).

## Evidence
- `tests/golden/learn-path.test.ts`: every reference solution needs only offered sensors and offered actions; every sensor is introduced exactly once, in a level whose reference solution uses it.
- `src/ui/program/TransitionTable.test.tsx`: offered sensors.
- E2E: L10 shows only two action buttons (`levels.spec.ts`); `e2e/tester-feedback.spec.ts`.

## History
- Recorded 2026-11-26 as "Tester feedback: sensors step by step, demo, slimmer table, completion dialog, touch", which bundled eight points of one test.
- Split on 2026-11-26: less obtrusive help and less text in the table → ADR-047; completion dialog → ADR-085; demo → ADR-086; touch → ADR-038; „Zustand hinzufügen“ (Add state) below the states and „+ Neuer Zustand“ (+ New state) in the target selection → `ui-and-interactions.md`.
- Actions step by step merged in from ADR-049 (2026-11-26).
