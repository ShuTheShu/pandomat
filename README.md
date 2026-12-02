<p align="center">
  <img src="public/icons/icon-192.png" width="96" height="96" alt="Pandomat app icon: a panda">
</p>

<h1 align="center">Pandomat</h1>

<p align="center">
  <b>„Wenn … dann … Panda!“</b> – programming with automata, for children aged 10 and up<br>
  <a href="#try-it"><b>Download and try it</b></a> ·
  <a href="docs/user-guide.md">Guide for teachers</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#for-developers">For developers</a>
</p>

![A level in Pandomat: the task and the garden on the left, the program as a transition table on the right, the debugger paused at step 7](docs/media/screenshots/table-and-debugger.png)

Pandomat is a German-language, offline-capable learning environment for **deterministic Mealy automata**, made for computer science lessons from grade 7 and for children who learn on their own. A panda walks through a garden. First the children steer it button by button; then they teach it tasks with **states and rules** – „Wenn Felsen vorne, dann rechts drehen“ (if a rock is in front, then turn right) – as a transition table or a state diagram, and watch every step in the debugger. Later they build **acceptors** that decide whether a row of flowers belongs to a language. The idea comes from Kara, the ladybug programmed with finite automata ([acknowledgements](#acknowledgements-kara)).

**Status:** web version `1.0.0-rc.1` (release candidate), milestones M1–M7 complete; Android follows with M8. Evidence: [`release-report-web.md`](docs/development/release-report-web.md), [`progress.md`](docs/development/progress.md).

## Key features

- **A learning path that children finish on their own:** 63 levels in 10 chapters on a garden-path map, from steering by hand to automata with several states and acceptors; 35 short introductions, step-by-step guides, hints revealed one by one, a „Hilfe“ (help) button that asks what the child needs, a glossary of 47 terms and optional puzzle levels.
- **One automaton, two editors:** the transition table and the graphical state diagram edit the same model; on phones the table is the main editor and the diagram stays one tap away.
- **A debugger that explains:** run, single step, step back; the active state and rule are highlighted, and a failed run says in words where and why it got stuck.
- **Real test worlds:** every level checks one program against several gardens, so a solution has to be general, not memorised.
- **Many kinds of tasks:** write a program, fix a broken one, complete or continue one, predict what a program does („Was passiert?“), tell automata apart, and acceptors with four help stages.
- **Sandbox and level editor:** design gardens, write programs freely, create own levels and share them as a file or a pack.
- **Private by design:** no account, no cloud, no tracking. Everything is stored in the browser on the device, with backup and import, and several profiles for children sharing one device.
- **Works everywhere, also offline:** phone, tablet and desktop in any current browser; installable as an app (PWA) and usable without internet after the first load.
- **Accessible:** checked against WCAG 2.2 AA with axe, fully usable by keyboard, never relies on colour alone.
- **Built with care:** deterministic engine with a formal specification, a reference solution for every built-in level tested in CI, ~94 % unit-test coverage, end-to-end tests in Chromium, Firefox and WebKit on four screen sizes.
- **Open:** code under MIT, learning content and graphics under CC BY 4.0 – schools may host their own copy.

## Screenshots

| | |
|:---:|:---:|
| ![The start page with a small garden, the panda and the button „Los geht's“](docs/media/screenshots/start.png) | ![The learning path as a garden way with completed stations](docs/media/screenshots/learning-path.png) |
| **Start page** – one button leads to the next level | **Learning path** – 63 levels as a garden way |
| ![A program with four states as a state diagram](docs/media/screenshots/state-diagram.png) | ![A solved maze level with the „Super, geschafft!“ panel](docs/media/screenshots/level-solved.png) |
| **State diagram** – the same program as the table | **Solved** – all test gardens passed, on to the next level |
| ![The sandbox with tools to design a garden and an empty program](docs/media/screenshots/sandbox.png) | <img src="docs/media/screenshots/phone.png" width="260" alt="Pandomat on a phone: the debugger tab with the garden in the middle of a run"> |
| **Sandbox** – own gardens and programs | **On the phone** – the same app, one view at a time |

The screenshots are taken from the real production build by [`tools/capture-screenshots.mjs`](tools/capture-screenshots.mjs) (`pnpm build && pnpm screenshots`).

## Try it

### Download and run on your computer (no installation)

1. Download **[`pandomat-web.zip`](https://github.com/ShuTheShu/pandomat/releases/latest/download/pandomat-web.zip)** from the [latest release](https://github.com/ShuTheShu/pandomat/releases/latest) and unpack it.
2. Start it:
   - **Windows:** double-click `Pandomat starten (Windows).cmd`. It uses the PowerShell built into Windows; nothing to install.
   - **macOS:** double-click `Pandomat starten (Mac, Linux).command` (needs Python 3; macOS offers to install it).
   - **Linux:** `sh "Pandomat starten (Mac, Linux).command"` (needs `python3`).
3. The browser opens Pandomat. Keep the small server window open while you use the app; close it to stop.

The server listens on this computer only and always on the same address (`http://localhost:8317`), because the browser keeps the learners' progress per address. Opening `app/index.html` by double-click does **not** work: browsers allow the app only from a web server. Details, also for the security prompts of Windows and macOS: `LIESMICH.txt` (read me) in the ZIP and [`docs/development/deployment.md`](docs/development/deployment.md#download-package).

### Host it for a class

Copy the contents of the `app/` folder of the ZIP, unchanged, to any static web server with HTTPS – a school server, a web hosting package or GitHub Pages, also under a sub-path such as `/pandomat/`. No backend, no database, no configuration: [`docs/development/deployment.md`](docs/development/deployment.md).

### Run it from source

Prerequisites: Node.js 22.12 or newer and pnpm ([`docs/development/environment.md`](docs/development/environment.md) has the exact versions).

```sh
pnpm install
pnpm dev                       # development server: http://localhost:5173
pnpm build                     # production build to dist/
pnpm preview                   # serve the build: http://localhost:4173
pnpm package:web               # after a build: the download package in release/pandomat/
```

**Using the app** for teachers, parents and children: [`docs/user-guide.md`](docs/user-guide.md).
**Changes** in this version: [`docs/release-notes.md`](docs/release-notes.md).

## For developers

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
