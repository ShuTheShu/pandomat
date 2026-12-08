<p align="center">
  <img src="public/icons/icon-192.png" width="96" height="96" alt="Pandomat app icon: a panda">
</p>

<h1 align="center">Pandomat</h1>

<p align="center">
  <b>„Wenn … dann … Panda!“</b> – programming with automata, from about age 9<br>
  <a href="#try-it"><b>Download and try it</b></a> ·
  <a href="docs/user-guide.md">Guide for teachers</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#for-developers">For developers</a>
</p>

![A level in Pandomat: the task and the garden on the left, the program as a transition table on the right, the debugger paused at step 7](docs/media/screenshots/table-and-debugger.png)

Pandomat is an offline-capable learning environment in German and English for **finite automata**, made for computer science lessons and for children who learn on their own. A panda walks through a garden. First the children steer it button by button; then they teach it tasks with **states and rules** – „Wenn Felsen vorne, dann rechts drehen“ (if a rock is in front, then turn right) – as a transition table or a state diagram, and watch every step in the debugger. Later they build **acceptors** that decide whether a row of flowers belongs to a language, and finally automata that are **in several states at once** (NFAs). The idea comes from Kara, the ladybug programmed with finite automata ([acknowledgements](#acknowledgements-kara)).

**Who is it for?** Three garden paths, each harder than the one before; the ages are a rough guide for adults, not a limit:

| Path | Difficulty | From about |
|---|---|---|
| 1 „Panda-Programme“ – steering, sensors, states, mazes | „Einstieg“ (beginner) | age 9–10 |
| 2 „Panda-Profi“ – one action per rule, words and languages | „Fortgeschritten“ (advanced) | age 11–12 (grade 6/7) |
| 3 „Panda-Meister“ – several runs, NFAs, jumps, converting | „Meisterklasse“ (master class) | age 14–15 (grade 9/10 to upper secondary school) |

Path 3 is university material in many curricula; the app says so honestly on its card. More in the [guide for teachers and parents](docs/user-guide.md#for-teachers-and-parents-which-path-for-whom).

**Status:** web version `1.0.0-rc.1` (release candidate), milestones M1–M7 complete; Android follows with M8. Evidence: [`release-report-web.md`](docs/development/release-report-web.md), [`progress.md`](docs/development/progress.md).

## Key features

- **A learning path that children finish on their own:** 112 levels in 19 chapters on four garden paths, „Panda-Programme“, „Panda-Profi“, „Panda-Meister“ and „Panda-Detektiv“, from steering by hand to automata with several states, acceptors, automata with several runs and jumps, and patterns (regular expressions) to read, write and turn into automata; 66 short introductions, step-by-step guides, hints revealed one by one, a „Hilfe“ (help) button that asks what the child needs, a glossary of 69 terms and optional puzzle levels.
- **One automaton, two editors:** the transition table and the graphical state diagram edit the same model; on phones the table is the main editor and the diagram stays one tap away.
- **A debugger that explains:** run, single step, step back; the active state and rule are highlighted, and a failed run says in words where and why it got stuck.
- **Real test worlds:** every level checks one program against several gardens, so a solution has to be general, not memorised.
- **Many kinds of tasks:** write a program, fix a broken one, complete or continue one, predict what a program does („Was passiert?“), tell automata apart, and acceptors with four help stages.
- **Sandbox and level editor:** design gardens, write programs freely, create own levels and share them as a file or a pack.
- **Private by design:** no account, no cloud, no tracking. Everything is stored in the browser on the device, with backup and import, and several profiles for children sharing one device.
- **Works everywhere, also offline:** phone, tablet and desktop in any current browser; installable as an app (PWA) and usable without internet after the first load.
- **German and English:** the whole app, all levels and introductions included; it starts in the browser's language and switches in the settings.
- **Accessible:** checked against WCAG 2.2 AA with axe, fully usable by keyboard, never relies on colour alone.
- **Built with care:** deterministic engine with a formal specification, a reference solution for every built-in level tested in CI, ~94 % unit-test coverage, end-to-end tests in Chromium, Firefox and WebKit on four screen sizes.
- **Open:** code under MIT, learning content and graphics under CC BY 4.0 – schools may host their own copy.

## Screenshots

| | |
|:---:|:---:|
| ![The start page with a small garden, the panda and the button „Los geht's“](docs/media/screenshots/start.png) | ![The four learning paths as cards with their difficulty above the garden way of path 1](docs/media/screenshots/learning-path.png) |
| **Start page** – one button leads to the next level | **Learning path** – 112 levels as a garden way |
| ![A program with four states as a state diagram](docs/media/screenshots/state-diagram.png) | ![A solved maze level with the „Super, geschafft!“ panel](docs/media/screenshots/level-solved.png) |
| **State diagram** – the same program as the table | **Solved** – all test gardens passed, on to the next level |
| ![The sandbox with tools to design a garden and an empty program](docs/media/screenshots/sandbox.png) | <img src="docs/media/screenshots/phone.png" width="260" alt="Pandomat on a phone: the debugger tab with the garden in the middle of a run"> |
| **Sandbox** – own gardens and programs | **On the phone** – the same app, one view at a time |
| ![A pattern level: the pattern „(Bambus oder Lücke) beliebig oft, Lücke, Bambus“ as tiles; after „Lücke“ the places 2 and 3 are lit](docs/media/screenshots/pattern.png) | |
| **Patterns** – write a pattern, the places light up while the panda reads | |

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

### Stack

TypeScript, React and Vite as a progressive web app; the garden is drawn with PixiJS, the state diagram with React Flow, state lives in Zustand stores and progress in IndexedDB. The engine (`src/core`, `src/simulation`) is plain TypeScript without framework, DOM, clock or randomness, so the same program always gives the same run – in the debugger, the level checker and CI. Capacitor wraps the same build for Android (milestone M8, postponed). Module boundaries and data flow: [`docs/architecture/`](docs/architecture/).

### The game in brief

- **Garden:** a rectangle of at least 3 × 3 cells whose edges wrap around (a torus) – for walking, for the sensors and for pushing.
- **Objects:** the panda; „Bambus“ (bamboo) to pick up and put down, which may lie under the panda or a bonsai; rocks, which are fixed; **bonsai in a pot**, which the panda pushes. Huts, ponds or lanterns are decoration only.
- **Sensors:** rock in front / left / right, bonsai in front, on bamboo, and „Bambus?“ (which kind of bamboo). Each state selects the sensors it needs, at most five.
- **Actions:** step, turn left, turn right, pick bamboo, place bamboo – no inventory and no limited supply. A rule runs 0–20 actions as one atomic step; a level may allow only one.
- **Programs** are deterministic Mealy automata; **acceptors** are their restricted form that read a row of flowers and answer yes or no. In path 3 an acceptor may have several next states for one symbol and jumps without reading (NFAs and ε-NFAs); it says yes if at least one run ends in a yes state. In path 4 a **pattern** (a regular expression with „oder“, „beliebig oft“ and brackets) describes the language; the app runs it as its position automaton and checks a written pattern against the whole language.
- **Levels** check one program against all their test gardens; every built-in level ships a reference solution that CI runs.

The full rules: [`game-semantics.md`](docs/specification/game-semantics.md) and the binding [product decisions](docs/specification/accepted-product-decisions.md).

### Working on the code

1. Read [`AGENTS.md`](AGENTS.md), then [`BOOTSTRAP_AGENT_PROMPT.md`](BOOTSTRAP_AGENT_PROMPT.md) and [`docs/development/progress.md`](docs/development/progress.md).
2. Read the binding [product decisions](docs/specification/accepted-product-decisions.md), [engine semantics](docs/specification/game-semantics.md) and [definition of done](docs/specification/acceptance-criteria.md).
3. Understand the visual [reference hierarchy](docs/design/README.md) before you change assets.
4. New dependencies only after a license check ([license policy](docs/legal/license-policy.md), `pnpm licenses:check`).
5. Work along the [milestones](docs/development/roadmap.md); run `pnpm check` before every commit, and additionally `pnpm build` and `pnpm test:e2e` before a hand-off.

**Quality hierarchy:** Binding product decisions → formal game rules, diagnostics catalog and acceptance criteria → ADRs → product specification (`requirements.md`) and further specifications → UI specification → coding guidelines → reference images → historical ideas. In case of conflict, the higher level prevails. In particular, **no Blockly** in v1, and **no random extra mechanics** taken from illustrations.

### Signposts

| Topic | File |
|---|---|
| Overall specification | [`docs/specification/requirements.md`](docs/specification/requirements.md) |
| Formal engine semantics | [`docs/specification/game-semantics.md`](docs/specification/game-semantics.md) |
| Error codes and run status | [`docs/specification/diagnostics-and-run-status.md`](docs/specification/diagnostics-and-run-status.md) |
| Coding guidelines and glossary | [`docs/development/coding-guidelines.md`](docs/development/coding-guidelines.md), [`docs/development/glossary.md`](docs/development/glossary.md) |
| Security and recovery | [`docs/security-and-recovery.md`](docs/security-and-recovery.md) |
| Level, test world and progress model | [`docs/specification/level-and-project-model.md`](docs/specification/level-and-project-model.md) |
| Responsive UI / editors | [`docs/specification/ui-and-interactions.md`](docs/specification/ui-and-interactions.md) |
| Architecture (modules, data flow, Mermaid diagrams) | [`docs/architecture/`](docs/architecture/) |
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
