# ADR-082: Blossom kinds and the sensor „Blüte?“ (Blossom?)

**Status:** Accepted (2026-11-26; concept accepted by the project owner, implementation details by the coding agent – implements PD-023)  
**Applies to:** Panda Garden v1

## Context
Acceptors read words made of blossoms (ADR-040). The owner asked for a sensor „Blüte?“ (Blossom?) with more than two answers. Existing worlds, automata and hashes must stay valid.

## Decision
- World: `blossoms[].kind` with the value `white`. If the field is missing, it is the default kind `pink` (cherry blossom). The canonical form omits `pink`, so world and level hashes stay the same.
- Sensor `blossomKind` with `SENSOR_DOMAINS` (`none`, `pink`, `white`). Coverage, overlap and condition selection compute with the product of the domains.
- `blossomKind` comes last in the canonical sensor order, so existing automata keep their hashes.
- `placeBlossom` plants pink. `pickBlossom` and `noBlossomsRemaining` apply to every kind. `blossomAt` and `noBlossomsRemaining` have an optional field `kind`.
- Own graphic `blossom-white.svg`: a marguerite at the same size as the cherry blossom, different in shape and color.
- The world editor has the tool „Weiße Blüte“ (White blossom).
- The sensor appears in the sensor selection only where white blossoms are in play (PD-023); since ADR-045 it is also introduced step by step (L42).

## Alternatives
No alternatives were recorded.

## Consequences
The sensor list of PD-008 and the glossary now name six sensors.

## Evidence
`fixtures/golden/acceptor-cases.json`; `python tools/validate_bundle.py` (independent sensor domains); `tests/golden/learn-path.test.ts` (sensors step by step).

## History
- Split from ADR-040 on 2026-11-26.
