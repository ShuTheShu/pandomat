# Coding Guidelines – Panda Garden v1

**Verbindlich** für allen Code, alle Tests und alle Commits. Ergänzt `AGENTS.md` (Arbeitsweise) und die ADRs (Architektur). Bei Widerspruch gelten Produktentscheidungen und ADRs; dieses Dokument wird dann angepasst. Regeln, die ein Werkzeug prüfen kann, werden durch ESLint, TypeScript oder Tests erzwungen – nicht nur hier beschrieben.

## 1. Sprache und Benennung

- **Code, Bezeichner, Code-Kommentare, Testnamen und Commit-Nachrichten: Englisch.** Dokumentation in `docs/` und alle sichtbaren Texte: Deutsch (über i18n, ADR-023).
- Fachbegriffe folgen dem [Glossar](glossary.md); keine Synonyme im Code (`blossom`, nie `flower`; `bonsai`, nie `pot`; `testCase`, nie `testWorld`).
- `camelCase` für Variablen/Funktionen, `PascalCase` für Typen und React-Komponenten, `SCREAMING_SNAKE_CASE` nur für Diagnosecodes und echte Konstanten.
- Dateien: `kebab-case.ts`; React-Komponenten `PascalCase.tsx`; Tests `<name>.test.ts(x)` neben der getesteten Datei.
- Boolesche Namen als Aussage (`isRunning`, `hasBlossom`); Funktionen als Verb (`applyAction`, `validateAutomaton`).

## 2. TypeScript

- `strict: true`, zusätzlich `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`.
- Kein `any`; `unknown` an Systemgrenzen (Import, IndexedDB) und danach validieren. Kein `as` zur Umgehung von Typfehlern; erlaubt sind `as const` und eng begründete Ausnahmen mit Kommentar.
- Kein `!` (Non-Null-Assertion) außer in Tests.
- Diskriminierte Unions statt optionaler Felder-Kombinationen (`{ status: 'error'; diagnostic } | { status: 'haltedNormally' }`); `switch` über Unions endet mit einer `assertNever`-Prüfung.
- Fachdaten sind `readonly` (`ReadonlyArray`, `Readonly<…>`); Mutation nur in lokalen Arbeitskopien innerhalb einer Funktion.
- `import type` für reine Typimporte. Keine Default-Exporte außer wo ein Werkzeug sie verlangt (z. B. Konfigurationsdateien).
- Keine `enum`s; stattdessen String-Literal-Unions und `as const`-Arrays (`SENSORS`, `ACTIONS`).

## 3. Modulgrenzen (ADR-019)

- Importe nur entlang der Tabelle in ADR-019; ESLint und `tests/architecture/` prüfen das.
- `core/` und `simulation/` sind **rein**: keine DOM-, Node-, Browser- oder Framework-APIs, keine Zeit (`Date.now`), kein Zufall (`Math.random`), keine globalen veränderlichen Zustände, keine Ein-/Ausgabe.
- Jede Fachregel existiert genau einmal in `core/`. UI, Renderer und Tests berechnen Spielregeln nie selbst nach.
- Plattformzugriffe (Capacitor, Dateien, Lebenszyklus) nur über Interfaces in `platform/`.

## 4. Fehlerbehandlung

- Erwartbare Fehler (Validierung, Aktionsfehler, Import) sind Werte: `Result<T, Diagnostic[]>` bzw. Diagnosen nach [`diagnostics-and-run-status.md`](../specification/diagnostics-and-run-status.md). Keine Exceptions für Fachfehler.
- Exceptions nur für Programmierfehler (verletzte Invarianten); sie werden an der App-Grenze gefangen, mit Hinweis angezeigt und nie still geschluckt.
- Neue Fehlerfälle bekommen einen neuen Code im Katalog, i18n-Keys und einen Test – keine freien Fehlertexte.

## 5. Determinismus und Daten

- Iterationsreihenfolge darf Ergebnisse nicht beeinflussen; Mengen werden vor Ausgabe/Vergleich kanonisch sortiert (ADR-020).
- Gleichheit von Fachdaten über `canonicalize`, nicht über Objektidentität oder `JSON.stringify`.
- IDs für neue Objekte erzeugt `state/` (z. B. `crypto.randomUUID()`) und übergibt sie an `core/`-Befehle; `core/` erzeugt keine IDs.
- Alle Grenzen aus PD-007 kommen aus einer zentralen Konstante in `core/limits.ts`.
- Importierte Daten: Größe → `JSON.parse` → Schema (Ajv-Standalone, ADR-021) → Migration → semantische Validierung. Nie `eval`, `new Function` oder dynamisches `import()` mit Daten.

## 6. React, Zustand und PixiJS

- Funktionskomponenten und Hooks; keine Fachlogik in Komponenten – sie rufen Befehle/Anwendungsfälle aus `state/` auf und lesen über Selektoren.
- Zustand-Stores halten unveränderliche Dokumente; Aktualisierung durch Ersetzen, nicht durch Mutation. Selektoren sind rein und memoisiert, wo nötig.
- Undo/Redo nur über die Dokumenthistorie (ADR-022), nie über Komponentenzustand.
- Der PixiJS-Renderer liest Snapshots und erzeugt Animationen daraus; er schreibt nie in Fach- oder Store-Zustand. Pixi-Objekte werden beim Unmount zerstört (`destroy`).
- Sichtbare Texte nur über `t()`; keine Textliterale in JSX (Test, ADR-023). `aria-*`-Texte ebenso.
- Barrierefreiheit (PD-010): native Elemente vor ARIA (`<button>` statt `div` mit `onClick`), jede Aktion per Tastatur erreichbar, sichtbarer Fokus, Status nie nur über Farbe, Touch-Ziele ≥ 44 × 44 px, `prefers-reduced-motion` beachten.
- Styling über zentrale Design-Tokens (CSS Custom Properties); keine hartkodierten Farben in Komponenten.

## 7. Tests

- Jede fachliche Änderung bringt Tests mit (`AGENTS.md`). Core/Simulation: ≥ 90 % Statements und Branches.
- Golden-Fixtures in `fixtures/golden/` werden über Adapter in `tests/golden/` **unverändert** ausgeführt; Fixtures werden nie an die Implementierung angepasst, sondern nur bei einer dokumentierten Spezifikationsänderung.
- Testnamen beginnen mit der Abnahme-ID, wenn eine existiert: `it('TOR-01 wraps east to west', …)`.
- Keine Tests, die nur Mocks prüfen; gemockt werden nur Plattformgrenzen (`platform/`). Kein `skip`/`only` im Hauptzweig; instabile Tests werden repariert, nicht deaktiviert.
- Snapshot-Tests nur für kanonische Fachdaten oder bewusste visuelle Baselines, nicht für ganze Komponentenbäume.
- E2E (Playwright) interagiert wie Nutzer über Rollen und Labels (`getByRole`), nicht über CSS-Klassen.

## 8. Formatierung und Lint

- Prettier ist maßgeblich (Konfiguration im Repo); keine manuellen Formatdiskussionen. `.editorconfig` gilt für alle anderen Dateien.
- ESLint ohne Warnungen (`--max-warnings 0`). Regelabschaltungen nur zeilenweise mit Begründung: `// eslint-disable-next-line <regel> -- <Grund>`.
- Kommentare erklären das *Warum*; Verweise auf Spezifikation als `// PD-005`, `// game-semantics §6`.

## 9. Abhängigkeiten

- Nur Pakete aus `bootstrap/dependencies.json`; jede neue Abhängigkeit braucht Begründung, Lizenzprüfung (ADR-027) und Einträge in `docs/legal/third-party-licenses.md` im selben Commit.
- Exakte Versionen über `pnpm-lock.yaml`; kein `latest`, keine Git-Abhängigkeiten.

## 10. Git

- **Branches:** `main` bleibt grün. Arbeit auf kurzlebigen Branches `<type>/<thema>` (z. B. `feat/core-world-rules`), Übernahme per Fast-Forward oder Rebase, kein Squash (die Historie soll die echten Arbeitsschritte zeigen), kein Force-Push auf `main`.
- **Conventional Commits** auf Englisch: `<type>(<scope>): <summary>`, Summary im Imperativ, ≤ 72 Zeichen. Typen: `feat`, `fix`, `test`, `docs`, `chore`, `refactor`, `perf`, `build`, `ci`.
- **Scopes:** `core`, `automata`, `sim`, `world`, `render`, `editor`, `table`, `graph`, `debugger`, `level`, `persistence`, `i18n`, `a11y`, `pwa`, `android`, `platform`, `deps`, `ci`, `spec`, `adr`, `design`, `legal`, `fixtures`, `tools`.
- Vor jedem Commit: `pnpm typecheck`, `pnpm lint`, `pnpm test` und `python3 tools/validate_bundle.py`; vor Merge zusätzlich `pnpm build` und `pnpm test:e2e`. Fehlgeschlagene Prüfungen nicht übergehen; Hooks nie mit `--no-verify` umgehen.
- Ein Commit ist eine fachliche Einheit inklusive Tests und Doku-Anpassung.

## 11. Definition of Done je Änderung

Typecheck, Lint, Tests grün; neue Diagnosecodes katalogisiert und übersetzt; Glossar beachtet; betroffene Spezifikation/ADR aktualisiert; Lizenzdoku bei neuen Abhängigkeiten; `docs/development/progress.md` nach jedem Meilenstein mit Datum, Commit und ausgeführten Befehlen.
