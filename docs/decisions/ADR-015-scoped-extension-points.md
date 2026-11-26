# ADR-015: Targeted extension points without overengineering

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
Sensors, world objects or further automaton kinds may follow later, but must not delay v1.

## Decision
Small registrable interfaces for sensors, actions and topology, and clear persistence schemas; implement only v1 functionality.

## Alternatives
- Full plugin architecture: too early.
- Hard-wiring everything: costly rework.

## Consequences
Adding a new sensor ID requires tests, schema and i18n, but no rework of the rendering pipeline.

## Evidence
Architecture import checks, golden tests, and an ADR for any real scope extension.

## History
- Translated to English on 2026-11-26.
