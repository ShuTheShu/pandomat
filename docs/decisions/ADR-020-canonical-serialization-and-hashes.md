# ADR-020: Canonical serialization and content hashes

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
`nonfunctional.md` requires bitwise-equivalent successor states; `architecture.md` and the level model require content hashes to bind test results to the level and automaton version. No procedure had been defined.

## Decision
- `core` provides `canonicalize(value): string`: UTF-8 JSON without unnecessary whitespace, object keys sorted by Unicode code point, integers only (all v1 formats are integer). For this subset this matches RFC 8785 (JCS).
- Sets are sorted before serializing: `rocks`, `bonsais`, `blossoms` by `(y, x)`; `states` and `transitions` by `id`; `selectedSensors` in the canonical order `rockFront, rockLeft, rockRight, bonsaiFront, onBlossom`. Orders that carry meaning are kept: `actions`, `testCases`, `hints`, `decoration`.
- Hash = `sha256:` + lowercase hex of the SHA-256 over the canonical bytes, computed in `persistence` via the Web Crypto API (`crypto.subtle`, available in browsers, the Android WebView and Node ≥ 20).
- `automatonHash` is computed over the **semantic** form: without state names and without editor layout. Renaming or moving nodes therefore does not invalidate test results. `levelHash` covers the whole level document.
- Determinism tests compare canonical strings, not object identity.

## Alternatives
- Hash over raw files: depends on formatting and order.
- Own SHA-256 implementation in the core: unnecessary, Web Crypto is available everywhere.

## Consequences
Exported files are sorted canonically but written with readable indentation (indentation does not affect the hash, since it is computed over the canonical form).

## Evidence
Property tests: permutations of sets yield the same hash; renaming a state does not change `automatonHash`, changing a condition does; roundtrip export → import yields an identical canonical form.

## History
- Translated to English on 2026-11-26.
