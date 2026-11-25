# ADR-021: JSON-Schema als einzige Strukturquelle, Validierung und Migrationen

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
`fixtures/schemas/` enthält JSON-Schemas; `dependencies.json` nannte zusätzlich `zod`. Zwei Strukturquellen würden auseinanderlaufen. Die `$id`-Werte passten nicht zu den Dateinamen, sodass `$ref`s nicht aufgelöst werden konnten.

## Entscheidung
- Die JSON-Schemas (Draft 2020-12) in `fixtures/schemas/` sind die **einzige** normative Strukturbeschreibung. `$id` lautet `https://panda-garden.invalid/schemas/<dateiname>`; Verweise sind relative Dateinamen; Schemas werden referenziert, nie kopiert.
- Die App validiert mit **Ajv** (MIT). Die Validatoren werden zur Build-Zeit als Standalone-Code erzeugt (`pnpm schemas:build`), damit zur Laufzeit kein `new Function`/`eval` nötig ist und eine Content Security Policy ohne `unsafe-eval` möglich bleibt. Der generierte Code wird nicht committet.
- Semantische Regeln (Belegung, Überlappung, Erreichbarkeit, Grenzen) prüft `core` gemäß `diagnostics-and-run-status.md`.
- `zod` wird nicht verwendet.
- `schemaVersion` ist je Format eine ganze Zahl. Migrationen sind reine Funktionen `migrate<Format>V<n>ToV<n+1>` in `persistence/migrations/` mit Vorher-/Nachher-Fixtures in `fixtures/migrations/`. Höhere unbekannte Versionen werden mit `UNSUPPORTED_SCHEMA_VERSION` abgelehnt.

## Alternativen
zod als Quelle und daraus JSON-Schema erzeugen: zusätzliche Abhängigkeit, Fixtures wären nicht mehr unabhängig. Ajv zur Laufzeit kompilieren: benötigt `unsafe-eval`.

## Konsequenzen
Neue Abhängigkeit `ajv` (Laufzeit-Hilfsmodule werden gebündelt); Lizenz gemäß ADR-027 dokumentieren. Der Python-Preflight prüft `$id`/`$ref`-Konsistenz und validiert Fixtures, sofern `jsonschema` verfügbar ist.

## Test-/Compliance-Nachweis
Alle Fixtures bestehen die Schemas; bösartige und zu große Import-Fixtures werden abgelehnt; jede Migration hat einen Fixture-Test.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
