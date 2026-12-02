# ADR-013: German first, localizable by structure

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Pandomat v1

## Context
The first user group is German-language teaching; future translations should not require UI rework.

## Decision
All visible strings, errors and help texts go through stable i18n keys; only a German translation file in v1. Internal identifiers are English.

## Alternatives
- Hard-coded German components: extensive changes later.
- Ten languages right away: high extra effort.

## Consequences
Missing keys are CI errors; number and plural formatting in one place.

## Evidence
Test for missing keys, German E2E error messages, l10n smoke test.

## History
- Translated to English on 2026-11-26.
- 2026-12-02: English added as a second locale (PD-066, ADR-128); German stays the source.
