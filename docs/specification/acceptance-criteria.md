# Definition of done and acceptance

The **specification bundle** itself does not count as a finished application. The acceptance criteria apply to the implementation.

## Hard gates

1. TypeScript type check, linting, unit/integration tests, web PWA build, and browser E2E run without errors.
2. Core engine >=90% statements/branches; all engine golden cases implemented (see `fixtures/golden`).
3. All built-in levels (at least six) have at least one required test world and a reference automaton that passes **all** required worlds with `haltedNormally` in the real headless test runner.
4. The 28 cases from `docs/testing/acceptance-matrix.md` can be shown as automated tests or documented E2E scenarios.
5. Web, tablet, and smartphone: a user can load a level, edit an automaton, run it, debug it, and see the result without a mouse.
6. An Android debug APK can be built, installed in the emulator, and opened; test of level editor access, program run, and local progress across an app restart.
7. The PWA runs offline after a complete first load; projects and levels can be used without a network.
8. Import/export round trip is semantically identical; backup/restore does not silently overwrite conflicts.
9. No third-party dependency with an unclear restrictive license; notice obligations met, lockfile/Android licenses documented.
10. Own images are documented in the repo with provenance; v1 uses no copied Kara/KaraWeb assets. Four panda directions consistent, blossom size identical across all views/animation phases.

## A continuous acceptance run

Create a new custom level → design an 8×8 world with panda/blossom/rock/bonsai → add a test world → create a shared Mealy automaton (2+ normal states, own active sensors per state) → run main and additional world → single step back → analyze the error in another test world → correct the program → pass all required worlds → progress visible → restart the app → reopen the project → export and import level/project → reproduce the same domain solution again. Repeat the same in the browser and the Android emulator.

## Transparent reporting

For every gate: executed command/test, date/environment, success/failure, path to the artifact/screenshot. Name unavailable SDKs or emulators as blockers; never report them as a success.
