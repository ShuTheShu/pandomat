# ADR-007: Atomic simulation steps and error model

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
A transition can contain several actions. Partial execution on an error would be hard to follow and to undo.

## Decision
Read sensors from a snapshot; execute actions sequentially on a working copy; on an error, roll back the whole transition. On success, the world and next state are committed as one logical step. Error, stop, manual stop and step limit are separate statuses.

## Alternatives
- Partial transition: error-prone UI.
- Re-reading sensors between actions: undermines the Mealy rule model.

## Consequences
Snapshot history and atomic test runs; the renderer and animations have no influence on the core.

## Evidence
Third action fails → world/state unchanged; distinguish missing transition, limit and stop.

## History
- Translated to English on 2026-11-26.
