# Pandomat

**Status: web version `1.0.0-rc.1` (release candidate), milestones M1–M7 complete.** As of November 26, 2026. Android follows with M8 (postponed by the project owner). Open items and all verification evidence: [`docs/development/release-report-web.md`](docs/development/release-report-web.md) and [`docs/development/progress.md`](docs/development/progress.md).

Pandomat is a German-language, offline-capable learning environment for deterministic Mealy automata, intended for children aged 10 and up and for computer science lessons. A panda moves through a garden. At first the children steer it themselves; then they write programs made of states and rules, as a transition table or a state diagram. The idea comes from Kara, the ladybug programmed with finite automata ([acknowledgements](#acknowledgements-kara)).

**What the app does:**

- **Learning path:** 63 levels in 10 chapters, laid out as a garden path with optional puzzle branches, with hints, a glossary and animated test runs.
- **Sandbox:** world editor, table, graph and debugger.
- **Custom levels:** create them and share them as a file or a pack.
- **Storage:** automatic, on the device, with backup. No account, no cloud, no telemetry.
- **Offline:** usable without internet after the first load (PWA).

## Try it out

```sh
pnpm install
pnpm dev        # development: http://localhost:5173
pnpm build      # production build to dist/
pnpm preview    # local build: http://localhost:4173
```

Prerequisites and all commands: [`docs/development/environment.md`](docs/development/environment.md).

**Using the app** for teachers, parents and children: [`docs/user-guide.md`](docs/user-guide.md).
**Publishing or hosting it yourself** (any static web server with HTTPS; schools may run their own copy or embed it in a learning platform): [`docs/development/deployment.md`](docs/development/deployment.md).
**Changes** in this version: [`docs/release-notes.md`](docs/release-notes.md).

## For coding agents

1. Read [`AGENTS.md`](AGENTS.md), then [`BOOTSTRAP_AGENT_PROMPT.md`](BOOTSTRAP_AGENT_PROMPT.md) and [`docs/development/progress.md`](docs/development/progress.md).
2. Read the binding [product decisions](docs/specification/accepted-product-decisions.md), [engine semantics](docs/specification/game-semantics.md) and [definition of done](docs/specification/acceptance-criteria.md).
3. Understand the visual [reference hierarchy](docs/design/README.md) before you change assets.
4. New dependencies only after a license check ([license policy](docs/legal/license-policy.md), `pnpm licenses:check`).
5. Work along the [milestones](docs/development/roadmap.md); run `pnpm check` before every commit, and additionally `pnpm build` and `pnpm test:e2e` before a hand-off.

## What is already settled

- Target audience: computer science lessons from grade 7; children aged 10 and up should be able to complete the learning path on their own (project owner, 2026-11-26). Sandbox **and** task mode.
- Six sensors (`rockFront`, `rockLeft`, `rockRight`, `bonsaiFront`, `onBlossom`, and `blossomKind`, shown as „Bambus?“ (Bamboo?)), of which each state **selects** up to five (never `onBlossom` together with `blossomKind`, PD-033); five actions; a rule runs a sequence of 0–20 actions as one step, and a level may allow only one (PD-011); deterministic Mealy automata and, as their restricted form, acceptors (PD-012).
- Board: rectangle from 3 × 3, **toroidal edges**, also for sensors and pushing a bonsai.
- Objects: panda, cherry blossom, rock, **bonsai in a pot**; blossoms under the panda and under a bonsai are allowed. Blossoms always have the same visual size.
- `placeBlossom` creates a blossom without an inventory; `pickBlossom` removes it. No limited supply.
- Freely usable level editor as a separate mode; all test worlds visible, individually debuggable and run with one shared automaton.
- A reference Mealy automaton is mandatory for **every bundled** level; CI must run the reference tests.
- Local progress (IndexedDB, levelId + revision), backup/import without silent overwriting.
- Web/PWA and Android (Capacitor) from one code base; Android emulator first, no store publication in v1.
- German first, translatability prepared structurally. No accounts, cloud or telemetry.
- Only our own game graphics; no KaraWeb files; code under MIT, content and graphics under CC BY 4.0, name and app icon reserved (PD-039).
- Runs on any static web server with HTTPS, also without own HTTP headers; schools may host an unmodified copy and other pages may embed it (PD-040).
- The app is called „Pandomat“ (panda + Automat), subtitle „Programmieren mit Automaten“ (programming with automata) (PD-043).

## Signposts

| Topic | File |
|---|---|
| Overall specification | [`docs/specification/requirements.md`](docs/specification/requirements.md) |
| Formal engine semantics | [`docs/specification/game-semantics.md`](docs/specification/game-semantics.md) |
| Error codes and run status | [`docs/specification/diagnostics-and-run-status.md`](docs/specification/diagnostics-and-run-status.md) |
| Coding guidelines and glossary | [`docs/development/coding-guidelines.md`](docs/development/coding-guidelines.md), [`docs/development/glossary.md`](docs/development/glossary.md) |
| Security and recovery | [`docs/security-and-recovery.md`](docs/security-and-recovery.md) |
| Level, test world and progress model | [`docs/specification/level-and-project-model.md`](docs/specification/level-and-project-model.md) |
| Responsive UI / editors | [`docs/specification/ui-and-interactions.md`](docs/specification/ui-and-interactions.md) |
| ADR index | [`docs/decisions/`](docs/decisions/) |
| Golden tests and acceptance matrix | [`fixtures/`](fixtures/) / [`docs/testing/`](docs/testing/) |
| Visual references and provenance | [`docs/design/`](docs/design/) |
| Project license | [`docs/legal/project-license.md`](docs/legal/project-license.md), [`REUSE.toml`](REUSE.toml) |
| Hosting | [`docs/development/deployment.md`](docs/development/deployment.md) |
| Dependencies and licenses | [`docs/development/dependencies.md`](docs/development/dependencies.md), [`docs/legal/`](docs/legal/) |
| Technical bootstrap and installation plan | [`bootstrap/`](bootstrap/) |
| CI | [`.github/workflows/`](.github/workflows/) |
| Final web report | [`docs/development/release-report-web.md`](docs/development/release-report-web.md) |
| Quality audit, plan and report (2026-11-28) | [`docs/quality/`](docs/quality/QUALITY_AUDIT.md) |
| Test strategy and commands | [`docs/testing.md`](docs/testing.md) |

## License

- **Code:** [MIT](LICENSE).
- **Learning content, documentation and game graphics:** [CC BY 4.0](LICENSES/CC-BY-4.0.txt) – free to reuse and change, also outside the app, with attribution.
- **Name „Pandomat“ and app icon:** reserved; unmodified copies may carry them, modified versions need their own ([`LICENSES/LicenseRef-Brand.txt`](LICENSES/LicenseRef-Brand.txt)).

Which license applies to which file: [`docs/legal/project-license.md`](docs/legal/project-license.md) and [`REUSE.toml`](REUSE.toml). The libraries are covered by their own licenses; see [`docs/legal/`](docs/legal/). The project owner created the reference images and released them for use; the game graphics are original vector graphics generated in this repository (provenance in [`docs/legal/asset-licenses.md`](docs/legal/asset-licenses.md)).

## Acknowledgements: Kara

The idea and the concept of Pandomat come from **Kara**, the ladybug that children program with finite automata. Kara was developed by Raimond Reichert at ETH Zürich and is described in the book „Programmieren mit Kara – Ein spielerischer Zugang zur Informatik“ by Raimond Reichert, Jürg Nievergelt and Werner Hartmann (Springer). It is available on [SwissEduc](https://www.swisseduc.ch/informatik/karatojava/kara/). From Kara come the figure in a grid world that is programmed as an automaton, the states that query sensors, and the rules that say what the figure does and which state follows; also the kinds of objects: something to pick up and put down (Kara's clover leaves, our blossoms), something to push (mushrooms, our bonsai) and something fixed (tree stumps, our rocks).

Pandomat is an independent reimplementation of this idea for the browser. No code, graphics, level data or texts were taken from Kara. Pandomat is not affiliated with the Kara authors and is not endorsed by them.

## Quality hierarchy

Binding product decisions → formal game rules, diagnostics catalog and acceptance criteria → ADRs → product specification (`requirements.md`) and further specifications → UI specification → coding guidelines → reference images → historical ideas. In case of conflict, the higher level prevails. In particular, **no Blockly** in v1, and **no random extra mechanics** taken from illustrations.
