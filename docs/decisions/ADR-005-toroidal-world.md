# ADR-005: Toroidal world geometry

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
The grid world needs unambiguous edge rules. A visually framed Zen garden world can suggest bounded edges, but the chosen learning model follows classic Kara behavior.

## Decision
Version 1 supports only a toroidal topology. Movement, all directional sensors and pushing bonsais use the same modulo-based coordinate mapping. The world is at least 3 × 3 cells. The topology is part of the serialized world model and of the documented semantics.

## Alternatives
- Bounded rectangle: visually more intuitive for beginners, but changes the program semantics.
- Configurable topology in version 1: more flexible, but increases test and UI complexity.

## Consequences
- The renderer makes edge crossings visible; a visible border must not suggest a wall.
- Reproducible wrap tests for all four directions, sensors, bonsais and undo/redo are mandatory.
- Later topologies are possible through an encapsulated coordinate strategy, but are not part of version 1.

## Evidence
Golden cases `TOR-*`, `SENSOR-*-TORUS`, `PUSH-WRAP` in `fixtures/golden/engine-cases.json`; acceptance cases TOR-01 to TOR-10.

## History
- Translated to English on 2026-11-26.
- Edge strip that explains the torus: ADR-050.
