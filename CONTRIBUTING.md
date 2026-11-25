# Contributing

Der erste Stand ist ein Spezifikations-Repository. Contributions müssen die [verbindlichen Produktentscheidungen](docs/specification/accepted-product-decisions.md) und [Semantik](docs/specification/game-semantics.md) einhalten.

- Code folgt den [Coding Guidelines](docs/development/coding-guidelines.md) und dem [Glossar](docs/development/glossary.md).
- Änderungen an fachlicher Semantik benötigen vorher Testfälle und eine dokumentierte ADR-Entscheidung (Vorlage: `docs/decisions/_TEMPLATE.md`).
- Neue Abhängigkeiten nur mit dokumentierten Lizenzen (`docs/legal/`).
- Grafiken niemals aus dem Original-Kara oder KaraWeb kopieren. Historische KI-Referenzen nicht als Sprite-Dateien verwenden.
- Typ- und Teständerungen gemeinsam committen, Conventional Commits verwenden.
- Für `docs/design` Änderung an Referenzquelle, Lizenzstatus und Beschreibung dokumentieren.
- Bei Änderung des JSON-Formats `schemaVersion`, Validierung und Migrationsprüfung anpassen.
- Keine Commit-Signatur, Tokens, persönlichen Daten oder APK-Schlüssel veröffentlichen.

Die Veröffentlichungslizenz des eigenen Projekts ist **noch offen**. Vor externen Beiträgen oder öffentlicher Verbreitung Rechte und Contributor-Regeln verbindlich klären.
