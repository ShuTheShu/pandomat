# Quality plan (2026-11-28)

The plan behind the hardening round. Findings and their IDs: [QUALITY_AUDIT.md](QUALITY_AUDIT.md); results: [QUALITY_REPORT.md](QUALITY_REPORT.md).

## Principles

Preserve behavior, reduce complexity, increase confidence, document decisions. Concretely:

- No change to the game rules, the data formats, the layout or the texts, except where a proven defect needs it (one new German text, Q-02).
- Every fix starts with a test that fails on the old code; every new property or table test is checked once against a deliberately broken engine.
- Refactors only where they make something testable (Q-08) or fix a measured cost (Q-09); large files stay as they are until a feature touches them.
- No new dependency: property tests use the existing seeded generator (`tests/support/prng.ts`).
- Small commits per finding, documentation in the same commit; nothing is pushed or merged without the project owner.

## Milestones

| # | Content | Findings |
|---|---|---|
| 1 | Audit, baseline, this plan | all |
| 2 | Proven defects with data-loss risk, then the critical test gaps | Q-01, Q-02, Q-04, Q-06, Q-07 |
| 3 | Targeted maintainability | Q-08, Q-09, Q-19 |
| 4 | CI gates, dependencies, documentation | Q-03, Q-05, Q-10, Q-18 |
| 5 | Full verification, report | – |

## Coverage gates for CI

A global percentage was meaningless on 2026-11-28 (65 % of all statements), because `ui` and `render` had almost no unit tests. The gates followed the risk per module:

| Module | Gate on 2026-11-28 (statements / branches / functions / lines) | Reason |
|---|---|---|
| `core`, `simulation` | 90 / 90 / 90 / 90 (unchanged) | The rules of the game; required since M1. |
| `persistence` | 95 / 88 / 92 / 95 (new) | Import checks and stored data; a regression can lose data. Measured 97.9 / 92.1 / 96.5 / 99.0. |
| `state` | 85 / 77 / 85 / 87 (new) | Autosave, sessions, import plans. Measured 89.5 / 81.7 / 89.0 / 91.0. |
| `ui`, `render`, `platform`, `app` | none | Browser-only code; E2E and pixel baselines guard it. |

**Amended on 2026-11-29** at the owner's request („Insgesamt ist mir die Test-Abdeckung zu niedrig“, overall coverage is too low): component tests for `ui`, tests for `platform`, `state` and the rest of `core` raised the total to 94.3 % / 91.9 %. A floor for all of `src` (92 / 89 / 95 / 92) now makes sense, next to raised gates per module and new ones for `platform` and `ui`; only `render` and `app` (WebGL) stay without a gate. The table is in [`docs/testing.md`](../testing.md#coverage-gates).

The gates are ratchets: raise them with the measured values, never lower them to make a change pass.

## Deliberately not in this round

| Topic | Why not now | Follow-up |
|---|---|---|
| Messages for rare read failures (Q-11) | Needs new user texts or a new diagnostic code (catalog, i18n, tests), i.e. a specification change. | F-03 |
| Automatic retry of failed writes (Q-12) | Changes the behavior decided in ADR-062. | F-04 |
| Blocked profile deletion (Q-13), failed lazy chunks (Q-14) | Need UX decisions and texts. | F-05, F-06 |
| E2E smells (Q-17) | Touches many specs; worth a round of its own with a full cross-browser run. | F-07 |
| Splitting large files (Q-15), browser APIs behind `platform/` (Q-16) | No concrete problem today; best done with the next feature or with M8. | F-08, F-09 |
| Open product questions (Q-22) | Decisions of the project owner. | – |
| Android | M8 is postponed by the project owner. | – |
