# Contributing

The first state is a specification repository. Contributions must follow the [binding product decisions](docs/specification/accepted-product-decisions.md) and [semantics](docs/specification/game-semantics.md).

- Code follows the [coding guidelines](docs/development/coding-guidelines.md) and the [glossary](docs/development/glossary.md).
- Changes to domain semantics require test cases and a documented ADR decision beforehand (template: `docs/decisions/_TEMPLATE.md`).
- Documentation follows the [documentation guide](docs/development/documentation.md): English, updated in the same commit as the behavior, one decision per ADR/PD, architecture diagrams as Mermaid in `docs/architecture/`.
- New dependencies only with documented licenses (`docs/legal/`).
- Never copy graphics from the original Kara or KaraWeb. Do not use historical AI references as sprite files.
- Commit type and test changes together; use Conventional Commits.
- For `docs/design`, document changes to the reference source, license status and description.
- When the JSON format changes, update `schemaVersion`, validation and migration checks.
- Do not publish commit signatures, tokens, personal data or APK keys.

The publication license of our own project is **still open**. Before external contributions or public distribution, rights and contributor rules must be settled bindingly.
