# `src/simulation` – headless simulation

Atomic Mealy step (`step.ts`), run to completion without history (`headless.ts`), interactive run with a status model and backward step (`run.ts`, `diagnostics-and-run-status.md` §7), history with checkpoints and replay (`history.ts`, ADR-028), level checker (`level-checker.ts`). May import only `core/`; the same purity rules as `core/`. The clock for `running` lives outside (M4).
