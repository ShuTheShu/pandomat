# Functional checklist for the implementation

**Do not tick off before it is implemented and verified.**

- [ ] A single core engine with defined world semantics and torus edges
- [ ] Exactly six sensors and five actions, correct bonsai pushing
- [ ] 0–5 activated sensors per normal state (never `onBlossom` with `blossomKind`) and `any` validation
- [ ] Mealy automaton: start, normal, and stop state, atomic steps with 0–20 actions per rule and the optional one-action level rule (PD-011)
- [ ] Headless runner with status and step limit
- [ ] Board graphics including panda in 4 directions, blossoms with constant size
- [ ] World editor including object palette, pan/zoom, undo/redo, and validation
- [ ] Graphical automaton editor including edges/loops/start/stop
- [ ] Fully synchronized transition table
- [ ] Start/pause/stop/reset/single step forward/back and debugger
- [ ] Task mode, at least six shipped levels, and referenced CI solutions
- [ ] Publicly accessible level editor as a separate mode
- [ ] Additional test worlds open, separate, each fully debuggable
- [ ] Result overview for all required worlds; `completed` only on overall success
- [ ] Local project and level library, progress per revision
- [ ] JSON export/import and conflict-aware complete backup
- [ ] Responsive desktop/tablet/smartphone layouts with table-first on phones
- [ ] German UI with i18n keys, accessibility basics
- [ ] PWA offline and Android project with documented emulator test
- [ ] License report and notices for the dependencies actually installed
- [ ] Reproducible lockfile, CI, documentation, ADRs, and real Git commits
