# Nine example levels and reference Mealy automata (seed fixtures)

These files are **concrete, machine-readable starting fixtures for the agent implementation**, not content already fully verified in the final core engine. The coding agent must run them through the real level runner, adapt the data format if migrations require it, and turn the CI gates green before they count as `bundled`.

Since M5 the levels themselves are shipped content in `src/content/levels/builtin-levels.json`; only the unshipped reference automata remain here. The level file contains nine levels (L01–L09, learning path per PD-008; L07–L09 need two states and use the torus edge), each with a main test world and an additional visible test world. `seed-reference-automata.json` contains one matching Mealy automaton for each. Every test world has its own success criterion with a normal stop. The same automaton object must be used for both world variants.

**Required:** `levelId`, `revision`, `referenceAutomaton` and all required test cases must be linked in CI. Never mark a reference solution that does not run as passed.
