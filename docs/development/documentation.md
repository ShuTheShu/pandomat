# Documentation guide

**Binding** for every change, by people and coding agents. It says which document to update for which kind of change, so the documentation stays true without a separate clean-up. `AGENTS.md`, the coding guidelines (§11) and the pull request template point here.

## Rules

1. **English.** All documentation, code comments, test names and commit messages are English. The app's visible texts (`src/i18n/locales/de.json`) and learning content (`src/content/*.json`) are German; their English translations live in `src/i18n/locales/en.json` and `src/content/locales/en/` (ADR-128). When a document names a German UI label, it quotes it exactly as the app shows it („Hilfe“) and adds an English gloss on first use: „Hilfe“ (Help).
2. **Same commit.** Documentation changes go into the commit that changes the behavior (coding guidelines §10: "a commit is one domain unit including tests and documentation"). A change is not done while a document still describes the old behavior.
3. **One decision per record.** A product decision is one `PD-NNN` in [`accepted-product-decisions.md`](../specification/accepted-product-decisions.md); an architecture or implementation decision is one ADR in [`docs/decisions/`](../decisions/README.md). Feedback rounds are not records: a round that leads to three decisions gives three records (or extends the existing record of the same decision). Rules for writing ADRs: [`docs/decisions/README.md`](../decisions/README.md#how-to-write-an-adr).
4. **Supersede, don't rewrite history.** When a decision changes, write the new record, mark the old one `Superseded by …` with the date, and add a dated line to its History section. Only editorial fixes are made in place.
5. **Facts, not claims.** Numbers (levels, chapters, tests, ADRs) are checked against the repository when written. "Done" or "tested" needs the command that was actually run (progress log, release report). Unknowns are written as open points, not left out.
6. **Diagrams as code.** Architecture diagrams are Mermaid blocks in Markdown (GitHub renders them). Keep each diagram small (about 25 nodes at most), name real modules, files and functions, and update the diagram in the same commit as the code it shows.
7. **Links stay valid.** Use relative links. File names of ADRs never change once committed. When a document is renamed, fix every link in the same commit; `python tools/validate_bundle.py` fails on broken relative links.

## What to update for which change

| Change | Update |
|---|---|
| Product behavior decided by the project owner | New or superseding PD in `accepted-product-decisions.md`; the specification it changes (`game-semantics.md`, `level-and-project-model.md`, `ui-and-interactions.md`, `requirements.md`); user guide; release notes |
| Architecture or implementation choice with real alternatives | New ADR (template `docs/decisions/_TEMPLATE.md`), row in `docs/decisions/README.md`; the affected page in `docs/architecture/` |
| Module boundary, new module, store or data flow | `docs/architecture/modules.md`, `state-and-ui.md` or `persistence.md` and their diagrams; ADR-019 if the import rules change (and `tests/architecture/`) |
| Engine semantics (sensors, actions, steps, run status) | `game-semantics.md`, `docs/architecture/simulation.md`, golden fixtures in `fixtures/golden/` and the independent check in `tools/validate_bundle.py` |
| New or changed diagnostic code | `diagnostics-and-run-status.md` catalog (checked by `tools/validate_bundle.py`), texts in `de.json` and `en.json` |
| New or changed visible text | German in `de.json`, English in `en.json` (same key, same placeholders; `tests/i18n/english.test.ts`) |
| File format (schema, new optional field) | `fixtures/schemas/*.json`, `level-and-project-model.md`, `docs/project-format.md`, `docs/architecture/domain-model.md`; schema version and migration per ADR-021/ADR-073 |
| Limits | `src/core/limits.ts`, PD-007 table, schemas (checked by `tests/spec/limits-consistency.test.ts`) |
| UI detail without real alternatives (position, label, size) | `ui-and-interactions.md` only |
| Learning content (levels, chapters, lessons, glossary) | `docs/architecture/content.md` if the mechanism changes; the English overlay (`pnpm i18n:content template <dir>`, translate, `apply <dir>`); user guide (chapter table, counts); release notes; README counts |
| Build, CI, hosting, PWA | `docs/architecture/build-and-delivery.md`, `docs/development/environment.md` or `deployment.md`, `.github/workflows/README.md` |
| New dependency | `docs/development/dependencies.md`, `docs/legal/third-party-licenses.md`, `THIRD_PARTY_NOTICES.md` (`pnpm licenses:update`) |
| Graphics | `docs/legal/asset-licenses.md`, `assets-manifest.json`, `docs/design/` |
| Anything that changes how the app looks (sprites, colours, layout, garden) | The documentation screenshots in `docs/media/screenshots/` (`pnpm build && pnpm screenshots`) and, after a visual review, the pixel baselines (`pnpm exec playwright test e2e/visual.spec.ts --update-snapshots`), in the same change |
| Visible change for teachers, parents or learners | `docs/user-guide.md` and the "Unreleased" section of `docs/release-notes.md` |
| Milestone or larger piece of work finished | Entry in `docs/development/progress.md`: date, branch and commits, what changed, checks actually run with results, open points |
| A known open problem | The open list of the latest progress entry; for releases also `docs/development/release-report-web.md` |

## Checks

- `python tools/validate_bundle.py` (part of `pnpm check`): ADR numbering and index, diagnostic catalog against `src/core/diagnostics.ts`, relative links in all Markdown files, fixtures (including the task-type golden cases) and reference levels per task type.
- `tests/spec/deployment.test.ts`: the CSP in `deployment.md` equals the build.
- `tests/spec/limits-consistency.test.ts`: limits in code and schemas.
- Review: the pull request template lists the documentation items; reviewers check them like code.
