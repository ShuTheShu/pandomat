# `src/simulation` – headless Simulation

Atomarer Mealy-Schritt (`step.ts`), Lauf bis zum Ende ohne Historie (`headless.ts`), interaktiver Lauf mit Statusmodell und Rückwärtsschritt (`run.ts`, `diagnostics-and-run-status.md` §7), Historie mit Checkpoints und Replay (`history.ts`, ADR-028), Level-Checker (`level-checker.ts`). Darf nur `core/` importieren; gleiche Reinheitsregeln wie `core/`. Der Takt für `running` liegt außerhalb (M4).
