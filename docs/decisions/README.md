# Architecture Decision Records

All ADRs are **accepted** product or architecture decisions unless marked otherwise. They do **not** confirm that an implementation or tests exist; the Evidence section names what proves it. `tools/validate_bundle.py` checks contiguous numbering and this index.

| ADR | Title | Status |
|---|---|---|
| 001 | [Shared web/Android codebase](ADR-001-shared-web-android.md) | Accepted |
| 002 | [Framework-independent core engine](ADR-002-framework-independent-core.md) | Accepted |
| 003 | [Deterministic Mealy automata as the v1 model](ADR-003-deterministic-mealy.md) | Accepted |
| 004 | [Sensor selection per state](ADR-004-state-specific-sensors.md) | Accepted |
| 005 | [Toroidal world geometry](ADR-005-toroidal-world.md) | Accepted |
| 006 | [Cherry blossoms without inventory](ADR-006-unlimited-blossoms.md) | Accepted |
| 007 | [Atomic simulation steps and error model](ADR-007-atomic-steps.md) | Accepted |
| 008 | [PixiJS for the world view](ADR-008-pixijs-world-renderer.md) | Accepted |
| 009 | [React Flow and a synchronized transition table](ADR-009-flow-and-table.md) | Accepted |
| 010 | [Mobile-first with the table as primary program editor](ADR-010-mobile-table-first.md) | Accepted |
| 011 | [Offline-first with IndexedDB](ADR-011-offline-first.md) | Accepted |
| 012 | [Versioned JSON exchange formats](ADR-012-versioned-serialization.md) | Accepted |
| 013 | [German first, localizable by structure](ADR-013-german-i18n.md) | Accepted |
| 014 | [License and asset governance](ADR-014-license-governance.md) | Accepted |
| 015 | [Targeted extension points without overengineering](ADR-015-scoped-extension-points.md) | Accepted |
| 016 | [Level editor open to everyone as a separate mode](ADR-016-level-editor-access.md) | Accepted |
| 017 | [Mandatory reference solutions for bundled levels](ADR-017-bundled-level-reference-solutions.md) | Accepted |
| 018 | [Locally stored learning progress](ADR-018-local-learning-progress.md) | Accepted |
| 019 | [Project structure and module boundaries](ADR-019-project-structure-and-module-boundaries.md) | Accepted |
| 020 | [Canonical serialization and content hashes](ADR-020-canonical-serialization-and-hashes.md) | Accepted |
| 021 | [JSON Schema as the only structure source, validation and migrations](ADR-021-schema-validation-and-migrations.md) | Accepted |
| 022 | [Editor documents, undo/redo and graph layout](ADR-022-editor-undo-and-layout.md) | Accepted |
| 023 | [Lightweight typed i18n layer without a library](ADR-023-lightweight-i18n.md) | Accepted |
| 024 | [Navigation without a router library](ADR-024-navigation-without-router.md) | Accepted |
| 025 | [File import and export on web and Android](ADR-025-file-import-export.md) | Accepted |
| 026 | [PWA, service worker and updates](ADR-026-pwa-update-strategy.md) | Accepted |
| 027 | [License allowlist and checking tools](ADR-027-license-allowlist-and-tooling.md) | Accepted |
| 028 | [Simulation history with checkpoints and deterministic replay](ADR-028-simulation-history.md) | Accepted |
| 029 | [World rendering with SVG sprites and a pure layout function](ADR-029-world-rendering-and-editor-interaction.md) | Accepted |
| 030 | [Separate world and program documents with their own undo histories](ADR-030-sandbox-program-editors-and-debugger.md) | Accepted |
| 031 | [Learning progress – when a level is in progress and when it is completed](ADR-031-learn-mode-and-level-editor.md) | Accepted |
| 032 | [IndexedDB database layout and projects](ADR-032-storage-exchange-and-recovery.md) | Accepted |
| 033 | [Content Security Policy without `unsafe-eval`](ADR-033-pwa-and-content-security-policy.md) | Accepted (amended by PD-040) |
| 034 | [Test the selected world first, as an animated run](ADR-034-learn-flow-graph-and-panda-after-owner-feedback.md) | Accepted |
| 035 | [The learning path is data, with optional branches](ADR-035-learning-path-content-and-engagement.md) | Accepted, amended by ADR-144 |
| 036 | [CI workflow for the web version](ADR-036-release-qa-ci-hosting-and-versioning.md) | Accepted |
| 037 | [At most one action per rule](ADR-037-one-action-per-rule-and-unambiguous-tasks.md) | Superseded by ADR-091 |
| 038 | [Scrolling the page takes precedence over zooming world and diagram](ADR-038-scroll-zoom-debugger-dock-path-and-help.md) | Accepted |
| 039 | [Automatic layout of the state diagram](ADR-039-automatic-graph-layout.md) | Accepted |
| 040 | [The acceptor is a restricted automaton of the same engine](ADR-040-acceptors-help-stages-and-blossom-kinds.md) | Accepted, amended by ADR-135 and ADR-136 |
| 041 | [Step-by-step guides that check the program and follow the run](ADR-041-step-by-step-guides.md) | Accepted (amended by ADR-123) |
| 042 | [Local profiles – one IndexedDB database per profile](ADR-042-local-profiles.md) | Accepted |
| 043 | [„Level neu beginnen“ (Restart level) resets one level as if it had never been opened](ADR-043-help-while-testing-and-level-restart.md) | Accepted |
| 044 | [Program help only open the first time, below the program, with an X](ADR-044-program-help-once-below-with-close.md) | Superseded → ADR-047 |
| 045 | [Sensors and actions are introduced step by step along the learning path](ADR-045-tester-feedback-sensors-demo-table-touch.md) | Accepted |
| 046 | [Introduction pages before levels with new terms and controls](ADR-046-lessons-before-levels.md) | Accepted |
| 047 | [One „Hilfe“ (Help) button per level that asks what kind of help is needed](ADR-047-one-help-and-three-ways-in.md) | Accepted (amended by ADR-123) |
| 048 | [Introductions are book stations on the path map](ADR-048-lessons-on-the-map-book-and-trying-alone.md) | Accepted |
| 049 | [Every introduction has its own motivating text and figures from the real game graphics](ADR-049-rich-lessons-and-actions-step-by-step.md) | Accepted |
| 050 | [Edge strip that explains the torus](ADR-050-torus-edge-strip.md) | Accepted |
| 051 | [Shrinking a world removes objects outside the new size](ADR-051-shrinking-a-world.md) | Accepted |
| 052 | [Visual regression with reviewed, platform-specific pixel baselines](ADR-052-visual-regression-baselines.md) | Accepted |
| 053 | [The world is read-only while a run exists](ADR-053-world-read-only-during-a-run.md) | Accepted |
| 054 | [Built-in levels live in the module `content`](ADR-054-builtin-levels-in-content-module.md) | Accepted |
| 055 | [When a level revision increases](ADR-055-level-revision-rule.md) | Accepted (amended by ADR-106) |
| 056 | [Test results are bound to the automaton's semantic form and the level revision](ADR-056-test-result-binding.md) | Accepted |
| 057 | [Reference solutions of custom levels are kept beside the level](ADR-057-custom-level-reference-solutions.md) | Accepted |
| 058 | [Direct control acts on a practice copy](ADR-058-direct-control-on-a-practice-copy.md) | Accepted |
| 059 | [First-run tour – the help opens by itself in the first program level](ADR-059-first-run-tour.md) | Accepted (amended by ADR-123) |
| 060 | [Fixed check order for imported files](ADR-060-import-check-order.md) | Accepted |
| 061 | [Two validation levels – exchange and stored](ADR-061-exchange-and-stored-validation-levels.md) | Accepted |
| 062 | [Autosave per document with a short debounce](ADR-062-autosave.md) | Accepted |
| 063 | [Last five versions of projects and custom levels](ADR-063-earlier-versions.md) | Accepted |
| 064 | [Quarantine instead of deleting invalid records](ADR-064-quarantine.md) | Accepted |
| 065 | [Three storage modes – writable, read-only, unavailable](ADR-065-storage-modes.md) | Accepted |
| 066 | [Import review – keep existing data by default](ADR-066-import-review.md) | Accepted |
| 067 | [The service worker precaches the complete build; updates need one click](ADR-067-service-worker-precache-and-update.md) | Accepted, amended by ADR-137 |
| 068 | [Panda sprites generated from shared vector shapes](ADR-068-generated-panda-sprites.md) | Accepted (amended by ADR-119) |
| 069 | [Task texts are unambiguous and checked against all test worlds](ADR-069-unambiguous-task-texts.md) | Accepted |
| 070 | [State diagram edges float between node borders and bend around other states](ADR-070-state-diagram-edge-routing.md) | Accepted (amended by ADR-107, ADR-124) |
| 071 | [The learning path map is computed from data and drawn as a garden path](ADR-071-learning-path-map.md) | Accepted |
| 072 | [Direct-control levels with difficulty 0](ADR-072-direct-control-levels.md) | Accepted |
| 073 | [New optional format fields stay in schema version 1 until 1.0 is published](ADR-073-optional-fields-in-schema-version-1.md) | Accepted |
| 074 | [Content of the built-in learning path and the difficulty scale](ADR-074-builtin-learning-path-content.md) | Accepted |
| 075 | [Readability rules for child-facing texts are tested](ADR-075-readability-rules.md) | Accepted |
| 076 | [Technical terms stay and are explained in a glossary](ADR-076-technical-terms-and-glossary.md) | Accepted |
| 077 | [Game feel without rewards – reactions, paw trail and confetti, no sounds](ADR-077-game-feel-without-rewards.md) | Accepted (amended by ADR-119) |
| 078 | [Hosting requirements without choosing a provider](ADR-078-hosting-requirements.md) | Accepted (amended by PD-040) |
| 079 | [The first complete web version is `1.0.0-rc.1`](ADR-079-release-candidate-version.md) | Accepted |
| 080 | [The debugger is a dock at the bottom edge](ADR-080-debugger-dock.md) | Accepted (amended by ADR-117) |
| 081 | [Four acceptor help stages, defined only in `acceptorRules(stage)`](ADR-081-acceptor-help-stages.md) | Superseded by ADR-133 |
| 082 | [Blossom kinds and the sensor „Blüte?“ (Blossom?)](ADR-082-blossom-kinds.md) | Accepted |
| 083 | [Acceptor levels describe a language by example words](ADR-083-acceptor-levels.md) | Accepted |
| 084 | [Resetting the learning path](ADR-084-reset-learning-path.md) | Accepted (amended by PD-065) |
| 085 | [Dialog „Super, geschafft!“ (Great, done!) after completing a built-in level](ADR-085-completion-dialog.md) | Accepted (amended by ADR-126) |
| 086 | [The demo replays the level's guide in a separate session](ADR-086-demo.md) | Accepted |
| 087 | [Encourage trying a level again alone after much help](ADR-087-try-again-alone.md) | Accepted |
| 088 | [The learning book lists all introductions](ADR-088-learning-book.md) | Accepted |
| 089 | [Tasks of an introduction and golden introductions](ADR-089-lesson-missions-and-golden.md) | Accepted |
| 090 | [Mini-worlds in introductions](ADR-090-mini-worlds-in-introductions.md) | Accepted |
| 091 | [Action sequences in a rule; one action per rule as a level rule](ADR-091-action-sequences-and-one-action-level-rule.md) | Accepted |
| 092 | [„Auf Blüte“ and „Blüte?“ exclude each other](ADR-092-exclusive-blossom-sensors.md) | Accepted |
| 093 | [Error boundary and start-up failure screen](ADR-093-error-boundary-and-start-failure-screen.md) | Accepted |
| 094 | [Relative base path for the web build](ADR-094-relative-base-path.md) | Accepted |
| 095 | [Identifiers never name members of `Object.prototype`](ADR-095-ids-never-name-object-prototype-members.md) | Accepted |
| 096 | [Start programs and edit locks](ADR-096-start-programs-and-edit-locks.md) | Accepted, amended by ADR-146 |
| 097 | [Start from the program of a previous level](ADR-097-start-from-a-previous-level.md) | Accepted |
| 098 | [Predictions with computed answers and proven cycles](ADR-098-predictions-with-computed-answers.md) | Accepted (amended by ADR-104 and ADR-143) |
| 099 | [Equivalence check for two acceptors](ADR-099-acceptor-equivalence-check.md) | Accepted, amended by ADR-135 |
| 100 | [Task type separate from the level mode; optional fields in schema v1](ADR-100-task-type-separate-from-mode.md) | Accepted |
| 101 | [State limit and split tool as level options](ADR-101-state-limit-and-split-tool-as-level-options.md) | Accepted |
| 102 | [Learn flow after tester feedback – page kinds, scroll position, optional guides and demo, task on top](ADR-102-learn-flow-after-tester-feedback.md) | Accepted |
| 103 | [Program editor and debugger after the tester feedback of 2026-11-26](ADR-103-editor-and-debugger-after-tester-feedback.md) | Accepted (amended by ADR-108) |
| 104 | [One question card, „Erst alle, dann Lauf“, and cells chosen on the world](ADR-104-one-question-card-and-cells-on-the-world.md) | Accepted |
| 105 | [Sensors a level withholds (`allowedSensors`)](ADR-105-sensors-a-level-withholds.md) | Accepted |
| 106 | [Test-world names are not part of the level semantics](ADR-106-test-world-names-outside-level-semantics.md) | Accepted |
| 107 | [Self-loop labels stand above their loop; further loops arch around them](ADR-107-self-loop-labels-above-their-loop.md) | Accepted (amended by ADR-124, ADR-125) |
| 108 | [Playback paced by actions – steps without an action take no time, the paw trail grows per action](ADR-108-playback-paced-by-actions.md) | Accepted |
| 109 | [Panda outfits are generated sprite sets behind logical sprite ids](ADR-109-panda-outfits-as-generated-sprite-sets.md) | Accepted (amended by ADR-119) |
| 110 | [A closed test on Cloudflare Pages behind Cloudflare Access, deployed by CI](ADR-110-closed-test-on-cloudflare-pages.md) | Accepted |
| 111 | [The display font „Fredoka“ is bundled with the app (OFL-1.1)](ADR-111-bundled-display-font-fredoka.md) | Accepted |
| 112 | [Complete rule sets are kept by the editor, not by the engine](ADR-112-complete-rule-sets.md) | Accepted |
| 113 | [Examples of an introduction play themselves in a garden](ADR-113-introduction-examples-play-themselves.md) | Accepted |
| 114 | [A failed step keeps where the panda got stuck, for showing it](ADR-114-failed-step-shows-where-it-got-stuck.md) | Accepted |
| 115 | [Action tiles replace the action selects](ADR-115-action-tiles.md) | Accepted |
| 116 | [A passing run checks the other test worlds](ADR-116-other-test-worlds-checked-by-themselves.md) | Accepted |
| 117 | [The debugger bar states the level's verdict; its details wait behind „Mehr“](ADR-117-debugger-bar-states-the-level-verdict.md) | Accepted |
| 118 | [On phones the next state of a rule is a second table row](ADR-118-phone-table-next-state-in-a-second-row.md) | Accepted |
| 119 | [A sixth generated pose `sad`, the emote `sad` and the halt mood of the world pane](ADR-119-sad-pose-and-halt-mood.md) | Accepted |
| 120 | [The level world takes the free screen height (`useFitWorldHeight`)](ADR-120-level-world-fits-the-free-screen-height.md) | Accepted |
| 121 | [One suggested station for the start page and the path map; „Zu meinem Panda“](ADR-121-one-suggestion-for-start-page-and-map.md) | Accepted, amended by ADR-134 |
| 122 | [Small popups are disclosures that `useDismiss` closes](ADR-122-small-popups-are-disclosures.md) | Accepted |
| 123 | [The slim guide bar folds per visit; its explanation is shown once per profile](ADR-123-slim-guide-bar.md) | Accepted |
| 124 | [Rule labels are chips, measured and laid out together so they avoid each other](ADR-124-rule-labels-laid-out-together.md) | Accepted |
| 125 | [The state diagram fits its measured content between 65 % and 160 %](ADR-125-diagram-fits-its-measured-content.md) | Accepted |
| 126 | [„Super, geschafft!“ is a non-modal panel that waits for the panda](ADR-126-completion-panel-waits-for-the-panda.md) | Accepted |
| 127 | [A download package with local starters on GitHub releases](ADR-127-download-package-on-github-releases.md) | Accepted |
| 128 | [English locale with a start-up locale loader and content overlays](ADR-128-english-locale-and-content-overlays.md) | Accepted, amended by ADR-144 |
| 129 | [Garden shapes, a shared ground line and ground decoration](ADR-129-garden-shapes-ground-line-and-decoration.md) | Accepted, amended by ADR-130 |
| 130 | [Garden style as a device preference, dressed after the layout per level](ADR-130-garden-style-as-device-preference.md) | Accepted, amended by ADR-131 |
| 131 | [Ground decoration in themed patches on a jittered grid](ADR-131-ground-decoration-in-themed-patches.md) | Accepted |
| 132 | [Acceptor rules in two views, chosen in the acceptor help store](ADR-132-acceptor-rule-views.md) | Accepted, amended by ADR-133 |
| 133 | [Three rule views in a profile store, and the level rule „Mit Falle“ / „Ohne Falle“](ADR-133-acceptor-views-and-level-rule.md) | Accepted, amended by ADR-135 |
| 134 | [Two learning paths in `learn-path.json`, numbered and ended per path](ADR-134-two-learning-paths.md) | Accepted |
| 135 | [Nondeterministic acceptors as sets of states, with chosen runs as input](ADR-135-nondeterministic-acceptors.md) | Accepted, amended by ADR-136, ADR-138, ADR-139, ADR-140, ADR-142 and ADR-143 |
| 136 | [Patterns as a small language of the core, run on the acceptor engine](ADR-136-patterns.md) | Accepted, amended by ADR-139 |
| 137 | [The open app looks for a new version when it comes back and once an hour](ADR-137-look-for-updates-on-resume.md) | Accepted |
| 138 | [The state table as a task type, and as a view of the automaton to convert](ADR-138-state-table-task.md) | Accepted, amended by ADR-140, ADR-141, ADR-145 and ADR-148 |
| 139 | [A conversion is checked on the whole language](ADR-139-given-language-check.md) | Accepted |
| 140 | [„Mitlaufen“ as a task type, and the Lauf-Tabelle for every acceptor](ADR-140-follow-run-task.md) | Accepted |
| 141 | [The state table also for automata with one next state per symbol](ADR-141-state-table-of-a-dfa.md) | Accepted |
| 142 | [„Finde alle Läufe“ as an option of „Lauf finden“](ADR-142-find-all-runs.md) | Accepted, amended by ADR-147 |
| 143 | [„Warum Ja oder Nein?“ as a question kind with a computed reason](ADR-143-why-question.md) | Accepted |
| 144 | [„Das kannst du jetzt“ as an optional recap of a chapter in `learn-path.json`](ADR-144-chapter-recap.md) | Accepted |
| 145 | [State table columns in the order of the rule table, and table answers per revision](ADR-145-state-table-in-rule-order.md) | Accepted |
| 146 | [Jumps as an edit kind of their own](ADR-146-jumps-as-an-edit-kind.md) | Accepted |
| 147 | [„Lauf finden“ writes the runs into a table](ADR-147-runs-written-into-a-table.md) | Accepted |
| 148 | [The „Sprungtabelle“ as a form of the state table task](ADR-148-jump-table.md) | Accepted |
| 149 | [The success criterion „Kein Bambus auf Feld“ (`noBlossomAt`)](ADR-149-no-blossom-at.md) | Accepted |

## How to write an ADR

- **One decision per ADR.** Context, the decision, the alternatives considered, consequences and evidence belong to exactly one decision. ADRs describe decisions, not feedback rounds: if one round of feedback leads to several decisions, write several ADRs (or extend the existing ADR for the same decision).
- **Numbers are contiguous.** Copy [`_TEMPLATE.md`](_TEMPLATE.md) as `ADR-NNN-short-english-slug.md` with the next free number and add a row to the table above. File names never change once committed, because other documents link to them.
- **Supersede, don't silently edit.** An accepted decision is changed by a new or merged record that says what changed and when; the old record gets `Status: Superseded – … (date)` and a link. Only editorial fixes (typos, links, translation) are made in place. Adjust the normative specifications and acceptance tests together with the decision.
- **Keep facts.** Numbers, test files, commands, dates and who decided stay exact; if no alternatives were recorded, say so instead of inventing them.
- **UI details are not ADRs.** Positions, sizes, labels and similar details without real alternatives belong in [`../specification/ui-and-interactions.md`](../specification/ui-and-interactions.md); the ADR keeps a one-line reference.
- Product decisions (PD-NNN) are in [`../specification/accepted-product-decisions.md`](../specification/accepted-product-decisions.md); an ADR names the PD it implements.

## Restructuring 2026-11-26

On 2026-11-26 the records were translated to English and restructured so that each ADR holds one decision. Every old number still exists with its file name and keeps the decision most central to its old title; split-out decisions got the numbers 050–090.

| Old ADR | Where its content lives now |
|---|---|
| 001–028 | Unchanged decisions, translated to English (same numbers). |
| 029 | 029 (world rendering); 050 (torus edge strip); 051 (shrinking a world); 052 (visual regression); keyboard operation, camera, new-world defaults and „Reset“ → `ui-and-interactions.md`; wheel zoom changed by 038. |
| 030 | 030 (separate world/program documents and undo); 053 (world read-only during a run); default grid → 039; layout, new-element defaults, graph operation, markers, simulation controls, speeds, animation → `ui-and-interactions.md`. |
| 031 | 031 (progress status); 054 (module `content`); 055 (revision rule); 056 (binding of test results); 057 (custom reference solutions); 058 (direct control); 059 (first-run tour); storage until M6 → history of 031, superseded by 032; learn-mode layout and level-editor details → `ui-and-interactions.md`. |
| 032 | 032 (database layout and projects); 060 (import check order); 061 (validation levels); 062 (autosave); 063 (earlier versions); 064 (quarantine); 065 (storage modes); 066 (import review); binding of results → 056; backup field `referenceSolutions` → 057; revision on restore/import → 055. |
| 033 | 033 (CSP); 067 (service worker, update, registration, icons). |
| 034 | 034 (test the selected world first); 068 (panda sprites); 069 (task texts); 070 (edge routing); grid 400 × 260 → 039; pixel budget → 052; result banner, test-world tabs, hints button, compact header → `ui-and-interactions.md`. |
| 035 | 035 (learning path as data); 071 (path map); 072 (direct-control levels); 073 (optional fields in schema version 1); 074 (content and difficulty scale); 075 (readability); 076 (technical terms and glossary); 077 (game feel without rewards); tour → 059; direct control in program levels → 058; small-screen layout and result texts → `ui-and-interactions.md`. |
| 036 | 036 (CI workflow, acceptance run); 052 (pixel baselines in CI); 078 (hosting); 079 (version `1.0.0-rc.1`). |
| 037 | 037 (one action per rule); 069 (unambiguous tasks, level review table); 055 (revision rule for built-in levels). |
| 038 | 038 (scrolling before zooming, now also touch); 080 (debugger dock); 071 (garden path); program help → 047; garden-path styling → `ui-and-interactions.md`. |
| 039 | 039 (automatic layout, with the grid history of 030 and 034); 070 (edges bending around states). |
| 040 | 040 (acceptor engine); 081 (help stages); 082 (blossom kinds); 083 (acceptor levels); format → 073; acceptor table as cards → `ui-and-interactions.md`. |
| 041 | 041 (guides, now with run hints and step text at the control); the button „Was muss ich jetzt tun?“ → 047. |
| 042 | 042 (profiles); 084 (reset learning path). |
| 043 | 043 (restart a level); run hints → 041; help opening as the introduction → 059; stale run shows „… testen“ → `ui-and-interactions.md`. |
| 044 | Stub; merged into 047. Close-button details → `ui-and-interactions.md`. |
| 045 | 045 (sensors and, merged from 049, actions step by step); 085 (completion dialog); 086 (demo); help size and table text → 047; touch → 038; „Zustand hinzufügen“ position and „+ Neuer Zustand“ → `ui-and-interactions.md`. |
| 046 | 046 (introduction pages, now with the three ways out and the routing of 048); step text at the control → 041. |
| 047 | 047 (one „Hilfe“ button, now including the program help of 038/044/048 and the help size of 045); three ways out → 046; tour opening on „Ich komme gar nicht weiter“ → 059. |
| 048 | 048 (book stations on the map); 087 (try again alone); 088 (learning book); 089 (tasks and golden); program help question and not sticky → 047; „Rundgang“ → 059; fallback titles → 046. |
| 049 | 049 (own text and figures); 090 (mini-worlds); actions step by step → 045. |
