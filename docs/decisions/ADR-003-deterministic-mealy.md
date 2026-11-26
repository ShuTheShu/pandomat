# ADR-003: Deterministic Mealy automata as the v1 model

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
Learners should see directly how sensor inputs determine actions and next states depending on the state.

## Decision
Only the deterministic Mealy model in v1, ordered actions per transition, named normal states and one terminal stop state; exactly one start state.

## Alternatives
- Moore/DFA/NFA: didactically interesting, but needlessly complex for the v1 editor and data model.
- Blockly: a different learning principle.

## Consequences
Transition validation and graph/table synchronization are central; an extension point for later models without v1 functionality.

## Evidence
Golden transition tests, unambiguous rule selection, stop/halt and error states.

## History
- Translated to English on 2026-11-26.
