# Coding guidelines – Panda Garden v1

**Binding** for all code, all tests, and all commits. Complements `AGENTS.md` (way of working) and the ADRs (architecture). In case of conflict, product decisions and ADRs apply; this document is then adjusted. Rules that a tool can check are enforced by ESLint, TypeScript, or tests – not only described here.

## 1. Language and naming

- **Code, identifiers, comments, test names, commit messages, and all documentation: English. Visible app texts and learning content: German, through i18n (ADR-023) and `src/content`.**
- Domain terms follow the [glossary](glossary.md); no synonyms in code (`blossom`, never `flower`; `bonsai`, never `pot`; `testCase`, never `testWorld`).
- `camelCase` for variables/functions, `PascalCase` for types and React components, `SCREAMING_SNAKE_CASE` only for diagnostic codes and real constants.
- Files: `kebab-case.ts`; React components `PascalCase.tsx`; tests `<name>.test.ts(x)` next to the tested file.
- Boolean names as statements (`isRunning`, `hasBlossom`); functions as verbs (`applyAction`, `validateAutomaton`).

## 2. TypeScript

- `strict: true`, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`.
- No `any`; `unknown` at system boundaries (import, IndexedDB), validated afterward. No `as` to work around type errors; `as const` and narrowly justified exceptions with a comment are allowed.
- No `!` (non-null assertion) except in tests.
- Discriminated unions instead of combinations of optional fields (`{ status: 'error'; diagnostic } | { status: 'haltedNormally' }`); a `switch` over unions ends with an `assertNever` check.
- Domain data is `readonly` (`ReadonlyArray`, `Readonly<…>`); mutation only in local working copies inside a function.
- `import type` for pure type imports. No default exports except where a tool requires them (e.g., configuration files).
- No `enum`s; use string literal unions and `as const` arrays (`SENSORS`, `ACTIONS`) instead.

## 3. Module boundaries (ADR-019)

- Imports only along the table in ADR-019; ESLint and `tests/architecture/` check this.
- `core/` and `simulation/` are **pure**: no DOM, Node, browser, or framework APIs, no time (`Date.now`), no randomness (`Math.random`), no global mutable state, no input/output.
- Every domain rule exists exactly once in `core/`. UI, renderer, and tests never recompute game rules themselves.
- Platform access (Capacitor, files, lifecycle) only through interfaces in `platform/`.

## 4. Error handling

- Expected errors (validation, action errors, import) are values: `Result<T, Diagnostic[]>` or diagnostics according to [`diagnostics-and-run-status.md`](../specification/diagnostics-and-run-status.md). No exceptions for domain errors.
- Exceptions only for programming errors (violated invariants); they are caught at the app boundary, shown with a notice, and never silently swallowed.
- New error cases get a new code in the catalog, i18n keys, and a test – no free-form error texts.

## 5. Determinism and data

- Iteration order must not influence results; sets are sorted canonically before output/comparison (ADR-020).
- Equality of domain data via `canonicalize`, not via object identity or `JSON.stringify`.
- `state/` creates IDs for new objects (e.g., `crypto.randomUUID()`) and passes them to `core/` commands; `core/` creates no IDs.
- All limits from PD-007 come from a central constant in `core/limits.ts`.
- Imported data: size → `JSON.parse` → schema (Ajv standalone, ADR-021) → migration → semantic validation. Never `eval`, `new Function`, or dynamic `import()` with data.

## 6. React, Zustand, and PixiJS

- Function components and hooks; no domain logic in components – they call commands/use cases from `state/` and read through selectors.
- Zustand stores hold immutable documents; updates by replacement, not by mutation. Selectors are pure and memoized where needed.
- Undo/redo only through the document history (ADR-022), never through component state.
- The PixiJS renderer reads snapshots and creates animations from them; it never writes to domain or store state. Pixi objects are destroyed on unmount (`destroy`).
- Visible texts only through `t()`; no text literals in JSX (test, ADR-023). The same applies to `aria-*` texts.
- Accessibility (PD-010): native elements before ARIA (`<button>` instead of a `div` with `onClick`), every action reachable by keyboard, visible focus, status never only through color, touch targets ≥ 44 × 44 px, respect `prefers-reduced-motion`.
- Styling through central design tokens (CSS custom properties); no hard-coded colors in components.

## 7. Tests

- Every domain change comes with tests (`AGENTS.md`). Core/simulation: ≥ 90% statements and branches.
- Golden fixtures in `fixtures/golden/` are run **unchanged** through adapters in `tests/golden/`; fixtures are never adapted to the implementation, only on a documented specification change.
- Test names start with the acceptance ID if one exists: `it('TOR-01 wraps east to west', …)`.
- No tests that only check mocks; only platform boundaries (`platform/`) are mocked. No `skip`/`only` on the main branch; flaky tests are fixed, not disabled.
- Snapshot tests only for canonical domain data or deliberate visual baselines, not for whole component trees.
- E2E (Playwright) interacts like users through roles and labels (`getByRole`), not through CSS classes.

## 8. Formatting and lint

- Prettier is authoritative (configuration in the repo); no manual formatting discussions. `.editorconfig` applies to all other files.
- ESLint without warnings (`--max-warnings 0`). Rules are disabled only per line with a reason: `// eslint-disable-next-line <rule> -- <reason>`.
- Comments explain the *why*; references to the specification as `// PD-005`, `// game-semantics §6`.

## 9. Dependencies

- Only packages from `bootstrap/dependencies.json`; every new dependency needs a justification, a license check (ADR-027), and entries in `docs/legal/third-party-licenses.md` in the same commit.
- Exact versions through `pnpm-lock.yaml`; no `latest`, no Git dependencies.

## 10. Git

- **Branches:** `main` stays green. Work on short-lived branches `<type>/<topic>` (e.g., `feat/core-world-rules`), merged by fast-forward or rebase, no squash (the history should show the real work steps), no force push to `main`.
- **Conventional Commits** in English: `<type>(<scope>): <summary>`, summary in the imperative, ≤ 72 characters. Types: `feat`, `fix`, `test`, `docs`, `chore`, `refactor`, `perf`, `build`, `ci`.
- **Scopes:** `core`, `automata`, `sim`, `world`, `render`, `editor`, `table`, `graph`, `debugger`, `level`, `persistence`, `i18n`, `a11y`, `pwa`, `android`, `platform`, `deps`, `ci`, `spec`, `adr`, `design`, `legal`, `fixtures`, `tools`.
- Before every commit: `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `python3 tools/validate_bundle.py`; before a merge also `pnpm build` and `pnpm test:e2e`. Do not skip failed checks; never bypass hooks with `--no-verify`.
- A commit is one domain unit including tests and documentation updates.

## 11. Definition of done per change

Typecheck, lint, tests green; new diagnostic codes cataloged and translated; glossary followed; affected specification/ADR updated; license documentation for new dependencies; `docs/development/progress.md` after every milestone with date, commit, and executed commands. Every document named for the change in [`documentation.md`](documentation.md) is updated in the same commit, including `docs/architecture/` diagrams, the user guide and the release notes.
