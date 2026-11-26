# ADR-001: Shared web/Android codebase

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
Panda Garden must serve desktop browsers, the PWA and Android phones/tablets from one functionally identical application.

## Decision
React/TypeScript/Vite as the shared UI and engine, Capacitor as the Android shell. No separate native Kotlin or Flutter reimplementation.

## Alternatives
- Separate Android frontend: double maintenance.
- Unity/Godot: oversized for the combined learning and automaton interface.

## Consequences
Uniform logic and data formats; Android WebView limits, file exchange and touch operation must be handled separately.

## Evidence
CI web build, Android `assembleDebug`, emulator smoke test with saving and the debugger.

## History
- Translated to English on 2026-11-26.
