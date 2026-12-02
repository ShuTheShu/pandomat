# ADR-023: Lightweight typed i18n layer without a library

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – product/architecture decision, not proof of implementation)  
**Applies to:** Pandomat v1

## Context
ADR-013 requires stable keys, missing keys as CI errors, and central plural and number formatting; v1 has German only. No i18n library had been chosen.

## Decision
- Own module `src/i18n/`: dictionary `locales/de.json` (nested keys, e.g. `editor.table.addTransition`), a type `MessageKey` derived from it, and a function `t(key, params)`.
- Placeholders `{name}`; plurals via key suffixes `_one` / `_other`, selected with `Intl.PluralRules('de')`; numbers via `Intl.NumberFormat('de-DE')`. No ICU parser.
- `<html lang="de">`; diagnostic texts via `diagnostic.<CODE>.title|detail` (see the diagnostics catalog).

## Alternatives
i18next/react-i18next or FormatJS: mature, but oversized for one language and extra license and update maintenance.

## Consequences
Missing keys already fail the typecheck. A test checks unused keys, diagnostic keys for every code and – via the TypeScript compiler API – that `src/ui/` contains no visible text literals in JSX. A later second language adds only one file and a locale selection.

## Evidence
Typecheck, i18n completeness test, JSX literal test, German E2E error messages.

## History
- Translated to English on 2026-11-26.
- 2026-12-02: a second dictionary `en.json`, `activateLocale` and `resolveLocale` added for PD-066 ([ADR-128](ADR-128-english-locale-and-content-overlays.md)).
