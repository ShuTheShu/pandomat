# Contributing

Pandomat is a working web app (release candidate `1.0.0-rc.1`); Android is postponed. Contributions must follow the [binding product decisions](docs/specification/accepted-product-decisions.md) and [semantics](docs/specification/game-semantics.md).

- Set up with [`docs/development/environment.md`](docs/development/environment.md); run `pnpm check` before every commit, and `pnpm test:coverage`, `pnpm build` and `pnpm test:e2e` before a pull request ([`docs/testing.md`](docs/testing.md)).

- Code follows the [coding guidelines](docs/development/coding-guidelines.md) and the [glossary](docs/development/glossary.md).
- Changes to domain semantics require test cases and a documented ADR decision beforehand (template: `docs/decisions/_TEMPLATE.md`).
- Documentation follows the [documentation guide](docs/development/documentation.md): English, updated in the same commit as the behavior, one decision per ADR/PD, architecture diagrams as Mermaid in `docs/architecture/`.
- New dependencies only with documented licenses (`docs/legal/`).
- Never copy graphics from the original Kara or KaraWeb. Do not use historical AI references as sprite files.
- Commit type and test changes together; use Conventional Commits.
- For `docs/design`, document changes to the reference source, license status and description.
- When the JSON format changes, update `schemaVersion`, validation and migration checks.
- Do not publish commit signatures, tokens, personal data or APK keys.

## License of contributions

The project is licensed under MIT (code) and CC BY 4.0 (content, documentation, graphics); the name and the app icon are reserved ([`docs/legal/project-license.md`](docs/legal/project-license.md)). A contribution is accepted under the license of the files it changes, as recorded in [`REUSE.toml`](REUSE.toml).

Every commit carries a sign-off, `git commit -s`, which adds `Signed-off-by: Name <email>`. With it you confirm the [Developer Certificate of Origin 1.1](https://developercertificate.org/): you wrote the change or have the right to submit it under the project's licenses. There is no separate contributor agreement.
