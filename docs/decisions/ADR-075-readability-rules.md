# ADR-075: Readability rules for child-facing texts are tested

**Status:** Accepted (2026-11-26; coding agent within the M6.5 brief of the project owner)  
**Applies to:** Panda Garden v1

## Context
The app targets children aged 10 and up who should manage the learning path alone (M6.5 brief).

## Decision
Task texts, panda sentences, hints, chapter texts and the glossary follow measurable rules: no sentence over 20 words, on average at most 12 words per sentence, always the informal „du“ form (you). The rules are a test, not a style recommendation.

## Alternatives
No alternatives were recorded.

## Consequences
Every later text group was added to the same check: step-by-step guides (ADR-041), introduction pages (ADR-046, ADR-049) and task retellings (ADR-047).

## Evidence
`tests/golden/learn-path.test.ts` (readability).

## History
- Split from ADR-035 on 2026-11-26.
