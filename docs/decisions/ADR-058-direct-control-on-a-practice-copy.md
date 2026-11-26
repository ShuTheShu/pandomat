# ADR-058: Direct control acts on a practice copy

**Status:** Accepted (2026-11-25, amended 2026-11-26; delegated to the coding agent and approved by the project owner – detailed decision within PD-020)  
**Applies to:** Panda Garden v1

## Context
PD-020 (formerly part of PD-009) lets learners steer the panda with the five actions without a program. The edited world must never change through it.

## Decision
- The five actions act on a practice copy of the world and use the same core actions as transitions. The edited world or test world stays unchanged.
- Direct control is locked during a run. „Zurücksetzen“ (Reset) discards the practice copy.
- For screen readers the buttons are named „‹Aktion› – direkt ausführen“ (‹action› – run directly). Otherwise they could be confused with the world editor's tools of the same name (WCAG 2.5.3: the visible text starts the name).
- Since M6.5 (ADR-035) program levels in learn mode no longer show „Panda direkt steuern“ (Steer the panda directly); the sandbox keeps it. Direct control in learn mode lives in the direct-control levels (ADR-072).

## Alternatives
No alternatives were recorded; PD-009/PD-020 already required that direct control never changes the edited world.

## Consequences
Direct-control levels (ADR-072) reuse this practice copy, add „Schritt zurück“ (Step back) and an action limit.

## Evidence
`src/state/levels.test.ts` (direct control); `e2e/program.spec.ts` (direct control in the sandbox).

## History
- Split from ADR-031 on 2026-11-26; the change for program levels comes from ADR-035.
