# ADR-044: Program help only open the first time, below the program, with an X

**Status:** Superseded – merged into ADR-047 (2026-11-26)  
**Applies to:** Panda Garden v1

The program help „Hilfe: So baust du ein Programm“ (Help: how to build a program) opened by itself only until it had been seen once (flags `program-help-seen` and `acceptor-help-seen` per profile), moved below table and graph, and got a close button with an X. Since ADR-048 it is a question in „Hilfe“ (Help) inside levels and stays below the program only in the sandbox. The current decision, including this history, is in [ADR-047](ADR-047-one-help-and-three-ways-in.md).
