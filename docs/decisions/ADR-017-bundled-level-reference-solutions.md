# ADR-017: Mandatory reference solutions for bundled levels

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
Tasks can become unsolvable unnoticed, especially when test worlds are added or the engine changes. A textual note on solvability is not enough.

## Decision
Every level shipped with the app has a versioned reference Mealy automaton as a test fixture. The same automaton must complete all required test worlds in the real core engine. CI runs these cases headless with a step limit and fails on any failure. Reference solutions for custom levels are optional; if missing, the UI marks solvability as unconfirmed.

## Alternatives
- No reference solutions: cheaper maintenance, no reliable proof of solvability.
- General solver: more complex, currently disproportionate and not suited to every didactic question.

## Consequences
- Fixtures per level revision, reproducible test data and clear CI error reports.
- Reference solutions need not be contained in end-user level files.
- A passing reference test proves that at least one solution exists, not its pedagogical quality.

## Evidence
Acceptance cases REF-01 to REF-05; CI reference run of all built-in levels, including a negative test.

## History
- Translated to English on 2026-11-26.
- Reference solutions of custom levels: ADR-057.
