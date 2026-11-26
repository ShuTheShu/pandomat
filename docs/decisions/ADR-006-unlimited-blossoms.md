# ADR-006: Cherry blossoms without inventory

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
The learning model should teach the five classic actions without hidden resource conditions.

## Decision
`placeBlossom` creates a blossom without inventory cost; `pickBlossom` removes an existing blossom without keeping a stock; at most one blossom per cell.

## Alternatives
Limited or single-object inventory: more realistic, but deviates from the chosen v1 model.

## Consequences
No inventory display, no inventory sensor; can optionally be modeled later. Picking or placing on invalid cells reports a clear error.

## Evidence
Repeated placing on different cells, double-place error, pick without blossom, and rollback.

## History
- Translated to English on 2026-11-26.
