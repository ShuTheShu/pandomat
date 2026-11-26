# ADR-004: Sensor selection per state

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
A global five-sensor truth table would force 32 rows even when a task needs only one sensor.

## Decision
Each normal state activates 0–5 of the five boolean sensors. Inactive sensors are ignored; selected conditions are `true|false|any`, with overlap validation.

## Alternatives
- All sensors global: hard to read.
- Freely composed JS conditions: higher complexity and a security problem.

## Consequences
The table editor shows only relevant sensors; reconfiguring requires revalidating existing transitions.

## Evidence
Test 0/1/5 sensors per state, 1/2/32 combinations, `any` overlap and missing transition.

## History
- Translated to English on 2026-11-26.
