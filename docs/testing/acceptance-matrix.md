# Panda Garden – acceptance matrix for PD-001 to PD-004

These cases are mandatory acceptance tests. In addition, property-based tests for coordinates and series of simulation steps are useful.

| ID | Area | Start / action | Expectation | Test level |
|---|---|---|---|---|
| TOR-01 | Torus | Panda at `(W-1,y)`, facing east, `move` | Panda at `(0,y)` | Unit/integration |
| TOR-02 | Torus | Panda at `(0,y)`, facing west, `move` | Panda at `(W-1,y)` | Unit |
| TOR-03 | Torus | Panda at `(x,0)`, facing north, `move` | Panda at `(x,H-1)` | Unit |
| TOR-04 | Torus | Panda at `(x,H-1)`, facing south, `move` | Panda at `(x,0)` | Unit |
| TOR-05 | Sensors | Rock on the opposite edge cell | Sensor in the direction of the edge detects the rock | Unit |
| TOR-06 | Sensors | Bonsai on the opposite edge cell | `bonsaiFront` detects the bonsai | Unit |
| TOR-07 | Pushing | Bonsai at the edge, target on the opposite side free | Panda and bonsai move with correct wrapping | Unit/integration |
| TOR-08 | Pushing | Bonsai at the edge, target on the opposite side blocked | Atomic error, world unchanged | Unit |
| TOR-09 | Graphics | Panda crosses the edge | Clearly readable crossing; exactly one logical step | E2E/visual |
| TOR-10 | Persistence | Export and import a torus world | Topology and objects unchanged | Integration |
| EDIT-01 | Access | Fresh installation without login | Mode „Level erstellen“ (create level) reachable | E2E web/Android |
| EDIT-02 | Write protection | Change a shipped level directly | Original stays unchanged | Integration/E2E |
| EDIT-03 | Copy | „Als eigenes Level kopieren“ (copy as custom level) | New editable ID and correctly copied data | Integration |
| EDIT-04 | Test worlds | Create an own test world and debug it individually | Same automaton, independent snapshot, complete debug functions | Integration/E2E |
| EDIT-05 | File | Export and import a custom level | Same valid level without reference to foreign code | Integration |
| REF-01 | Solvability | Test all shipped levels in CI | Every level with a reference automaton passes all required worlds | Integration/CI |
| REF-02 | Negative test | Deliberately break the reference solution of a test world | CI fails and names the level/test world | CI |
| REF-03 | Step limit | Automaton runs forever | Run ends at the limit without success | Unit/integration |
| REF-04 | Error status | Execution ends with a simulation error | Test failed, not `completed` | Integration |
| REF-05 | Custom levels | No reference solution stored | UI: „Lösbarkeit nicht bestätigt“ (solvability not confirmed) | E2E |
| PROG-01 | Start status | Level never started | `notStarted` | Unit |
| PROG-02 | Work | Project started, not fully passed | `inProgress`, work state preserved | Integration |
| PROG-03 | Completion | All required worlds passed | `completed` for the exact level revision | Integration |
| PROG-04 | Revision | Same level ID, higher revision | Old completion stays as history, new revision open | Integration |
| PROG-05 | Persistence | Restart app/browser | Status and work state preserved | E2E web/Android |
| PROG-06 | Backup | Export and import progress | Data restorable, conflicts not silently overwritten | Integration/E2E |
| PROG-07 | Protection | Retry an existing `completed` level without success | Confirmed completion of the same revision is preserved | Unit |
| PROG-08 | Separation | Export a level pack | No local learning results in the level pack | Integration |

## Definition of done

- All the tests above have been implemented and pass.
- At least one Android emulator test covers accessibility of the level editor, saving, and progress across a restart.
- CI runs all reference solutions for shipped levels.
- ADR-005 and ADR-016 to ADR-018 (the four ADRs for PD-001 to PD-004) are `Accepted` and agree with code and documentation.
- Changes to these decisions require a new ADR or the explicit replacement of an existing ADR.
