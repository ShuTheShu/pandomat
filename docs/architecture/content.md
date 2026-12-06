# Learning content as data

Everything a learner reads or solves on the learning path is data, not code: levels, the order of
the path, introductions, the glossary and the retold tasks. Adding a level or rewording a hint is a
JSON change plus tests; no component knows a level id. This keeps content reviewable by non-
programmers, lets the same engine check every level in CI, and keeps the path map and the book free
of hand-made graphics.

Current size: 86 built-in levels (5 direct-control, 43 program, 38 acceptor) in 15 chapters on three
paths, 15 of them optional, 50 introductions and 60 glossary terms. By task type (PD-034, PD-079): 73
build levels (three of them fix, three complete, three continue; eight convert a given automaton), 10
predict levels, 2 distinguish levels and 1 „Lauf finden“ level.

## Where content lives

```mermaid
flowchart LR
  subgraph shipped["src/content (shipped, read-only)"]
    levels["levels/builtin-levels.json"]
    path["learn-path.json"]
    lessons["lessons.json"]
    glossary["glossary.json"]
    retell["task-retell.json"]
  end
  subgraph loaders["typed loaders"]
    lLevels["levels.ts<br/>BUILTIN_LEVELS"]
    lPath["learn-path.ts<br/>LEARN_PATHS, pathEntries, nextMainLevel"]
    lLessons["lessons.ts<br/>lessonContent"]
    lGloss["glossary.ts<br/>glossaryTerm"]
    lRetell["task-retell.ts<br/>taskRetell"]
  end
  subgraph stateLayer["state"]
    lib["level-library.ts"]
    lp["learn-path.ts<br/>sensorsAvailableAt, actionsAvailableAt"]
    les["lessons.ts<br/>lessonFor, levelEntryRoute"]
  end
  refs["fixtures/levels/<br/>seed-reference-automata.json<br/>(not shipped)"]
  tests["tests/golden, validate_bundle.py"]
  levels --> lLevels --> lib
  path --> lPath --> lp
  lessons --> lLessons --> les
  glossary --> lGloss --> lp
  retell --> lRetell --> lp
  refs --> tests
  lLevels --> tests
```

`content` may import only types from `core` ([modules.md](modules.md)); the UI never imports content
directly but goes through `state` ([`state/learn-path.ts`](../../src/state/learn-path.ts) re-exports
the path, glossary and retold tasks). The JSON is cast to the `core` types without runtime
validation, because it ships with the app and is fully checked in CI.

## The files

| File | Shape | Used for |
|---|---|---|
| [`levels/builtin-levels.json`](../../src/content/levels/builtin-levels.json) | `{ format, schemaVersion, levels: Level[] }`, in path order | The built-in levels: metadata, story, hints, test worlds or acceptor words, optional guide. Read-only in the app; "Als eigenes Level kopieren" (copy as own level) makes an editable copy ([ADR-016](../decisions/ADR-016-level-editor-access.md)). |
| [`learn-path.json`](../../src/content/learn-path.json) | `{ paths: [{ id, title, intro, chapters: [chapterId], done: { title, text } }], chapters: [{ id, title, intro, levels: [{ levelId, optional?, concepts?, actions? }] }] }` | The two learning paths (PD-078, [ADR-134](../decisions/ADR-134-two-learning-paths.md)): name, the sentence on the path card, the chapters in order and the celebration at the end. Chapter order, main and optional („Knobel“, puzzle) levels, the glossary terms a level introduces („Neu in diesem Level“, new in this level), and the actions offered from a level on ([ADR-035](../decisions/ADR-035-learning-path-content-and-engagement.md), [ADR-045](../decisions/ADR-045-tester-feedback-sensors-demo-table-touch.md)). The paths take every chapter once and in order; `buildPaths` throws otherwise. |
| [`lessons.json`](../../src/content/lessons.json) | `{ lessons: Lesson[] }` (type in [`core/lesson.ts`](../../src/core/lesson.ts)) | „Einführung“ pages: title, lead, sections with paragraphs, example automata (optionally with `maxActionsPerRule` to show the split into single steps), figures, small worlds and „Probier es aus“ tasks ([ADR-046](../decisions/ADR-046-lessons-before-levels.md)). |
| [`glossary.json`](../../src/content/glossary.json) | `{ terms: [{ id, term, text, sensor? }] }` | The „Lexikon“ (glossary) in the help. A term with `sensor` unlocks that sensor in the program editor from the level that introduces it ([ADR-045](../decisions/ADR-045-tester-feedback-sensors-demo-table-touch.md)). |
| [`task-retell.json`](../../src/content/task-retell.json) | `{ retell: { [levelId]: string } }` | „Was muss ich nochmal tun?“ (what do I have to do again?) in the help: the task in simpler words ([ADR-047](../decisions/ADR-047-one-help-and-three-ways-in.md)). |
| [`fixtures/levels/seed-reference-automata.json`](../../fixtures/levels/seed-reference-automata.json) | `{ solutions: [{ levelId, revision, automaton \| answer }] }` | One reference automaton per built-in build level and revision, one reference answer per distinguish level; predict levels have none (PD-034). Used only by tests and the Python validator; never shipped, so solutions are not part of the bundle (PD-003, [ADR-017](../decisions/ADR-017-bundled-level-reference-solutions.md)). |

Derived behaviour that depends only on this data:

- **Paths, path map and numbering** (`LEARN_PATHS`, `pathEntries`, `pathOf`, `levelsOfPath`,
  `nextMainLevel`, `branchesOf` in [`content/learn-path.ts`](../../src/content/learn-path.ts); layout
  in [`ui/learn/path-layout.ts`](../../src/ui/learn/path-layout.ts)). Chapters and main levels are
  numbered within their path; „Weiter mit …“ (`nextMainLevel`) ends with each path (ADR-134).
  `LEARN_PATH` stays the flat list of every chapter, so the rules below read across both paths.
- **Offered sensors and actions** per level (`sensorsAvailableAt`, `actionsAvailableAt` in
  [`state/learn-path.ts`](../../src/state/learn-path.ts)): concepts and actions accumulate along the
  path; levels outside the path offer everything.
- **Whether a level has an introduction** (`lessonFor` in [`state/lessons.ts`](../../src/state/lessons.ts)):
  it has new concepts, a `lessons.json` entry, a new view of acceptor rules, or a level rule
  („Mit Falle“ / „Ohne Falle“) different from the previous acceptor level on the path
  (`hasAcceptorNews`).
- **The book** (`lessonBook`) and when a chapter turns golden (`lessonDone`).

## What guards the content

| Test | Checks |
|---|---|
| [`tests/golden/reference-levels.test.ts`](../../tests/golden/reference-levels.test.ts) | Every built-in level is valid; every build level has a reference automaton for its revision that passes all required test worlds with `checkLevel` and respects its locks; start programs of fix and complete levels fail; continue levels start with the predecessor's reference; every predict question is defined and traceable (at most 30 steps); stored distinguish answers are the computed ones; the PD-008 coverage rules hold for build levels; broken solutions fail and name level and world. |
| [`tests/golden/acceptor-levels.test.ts`](../../tests/golden/acceptor-levels.test.ts) | Each acceptor reference decides exactly the language of its description, compared with a hand-written predicate (`LANGUAGES`) on all short words; trivial automata never pass; every help stage occurs; the stage never goes down within a chapter. |
| [`tests/golden/learn-path.test.ts`](../../tests/golden/learn-path.test.ts) | The path lists every built-in level exactly once, in the order of `builtin-levels.json`; the three paths together hold every chapter once and in order, cut before „Eine Aktion pro Regel“ and before „Mehrere Läufe“, each numbered from 1 and with a celebration text; chapters start with a main level; concepts exist and are introduced once; difficulty 0 means direct control and comes first; references use only offered actions; every level has a story and at least two hints; sentences stay short enough for children from 10. |
| [`tests/golden/lessons.test.ts`](../../tests/golden/lessons.test.ts) | Introductions exist where the path needs them, use glossary terms only, have valid examples with the level's sensors that do not solve the level, and tasks that are open at the start and can be done. |
| [`tests/golden/level-guides.test.ts`](../../tests/golden/level-guides.test.ts) | Following each guide with the real editor commands leads to a program that completes the level; each step is done exactly by what it asks for. |
| [`tests/golden/level-descriptions.test.ts`](../../tests/golden/level-descriptions.test.ts) | Statements in task texts ("a rock straight ahead") are true for every test world. |
| [`tests/golden/task-retell.test.ts`](../../tests/golden/task-retell.test.ts) | Every built-in level, and no other id, has a retold task that is shorter than and different from the task. |
| [`tools/validate_bundle.py`](../../tools/validate_bundle.py) | Validates built-in levels and references against the JSON schemas and re-runs every reference with an independent implementation; requires that the references together use every sensor and action and cross a torus edge (PD-008). Per task type (PD-034): build references respect locks and `maxStates`; start programs of fix and complete levels do not pass every required world; the example program of a continue level passes its `fromLevel`; every question of a predict level has a defined answer; the stored answer of a distinguish level equals the shortest distinguishing word or `same`. |

| [`tests/i18n/english.test.ts`](../../tests/i18n/english.test.ts) | Every display text has an English translation made from the current German text; quoted interface labels match the English interface. |

## Translations

The German files are the source. English lives in overlays
`src/content/locales/en/<file>.json`: for every display text its path (for example
`levels/L01-vor-dem-felsen/hints/0`) maps to `{ text, source }`, where `source` is a hash of the
German text it was made from ([ADR-128](../decisions/ADR-128-english-locale-and-content-overlays.md),
PD-066). Ids, conditions, worlds and everything else the engine reads are never part of an overlay,
so a level is the same level in both languages.

```mermaid
flowchart LR
  de["builtin-levels.json<br/>lessons.json …<br/>(German)"] --> texts["contentTexts()<br/>path → German"]
  texts --> check["pnpm i18n:content<br/>missing / stale / extra"]
  check -->|template| todo["texts to translate"]
  todo -->|translate, apply| overlay["locales/en/*.json<br/>path → text + source hash"]
  de --> loader["levels.ts, lessons.ts …"]
  overlay -->|setContentOverlays at start-up| loader
  loader --> app["app in English"]
```

`src/app/main.tsx` loads the overlays with the English messages before it imports the rest of the
app, so the loaders apply them when they are first evaluated. Without overlays (German, and every
unit test) the loaders return the German data unchanged.

## Adding a level, end to end

1. **Write the level** in `src/content/levels/builtin-levels.json` at the position it has on the
   path. Give it a new id matching `ID_PATTERN`, `revision: 1`, `metadata` (title, description,
   difficulty, `story`), at least two `hints`, and either `testCases` (one `main`, optional
   `additional`, each with `haltedNormally` among its criteria and a `maxSteps`) or, for
   `mode: 'acceptor'`, an `acceptor` spec with alphabet, stage and words. Direct-control levels use
   `mode: 'direct'` and difficulty 0. A program level that allows only one action per rule sets
   `maxActionsPerRule: 1` (the levels of chapter 8 do).
2. **Add the reference automaton** for `(levelId, revision)` to
   `fixtures/levels/seed-reference-automata.json`. For direct-control levels it is a plain action
   sequence within the step limit; program references may use action sequences unless the level
   sets `maxActionsPerRule`. A level with a start program (`start`, PD-034) needs a reference that
   keeps the start program's ids and respects its `locks`. A predict level (`task.type: 'predict'`)
   needs no entry; a distinguish level stores `{ levelId, revision, answer }` instead
   ([`src/content/README.md`](../../src/content/README.md)).
3. **Place it on the path** in `src/content/learn-path.json`: chapter, `optional` if it is a side
   level, `concepts` for new glossary terms, `actions` if it unlocks actions.
4. **New terms** go into `src/content/glossary.json` (with `sensor` if the term is a sensor).
5. **Retell the task** in `src/content/task-retell.json`.
6. **Introduction**, if the level brings new terms, controls, a new view of acceptor rules or a changed level rule: add an entry to
   `src/content/lessons.json` (title different from the level, lead, sections, tasks).
7. **Guide**, if it is a tutorial or should answer „Ich komme gar nicht weiter“: add `guide` to the
   level. Any new control a step points at needs a `data-guide` attribute in the UI. Action steps
   name the position in the rule's action sequence with `index`.
8. **Acceptor levels:** add the language predicate to `LANGUAGES` in
   `tests/golden/acceptor-levels.test.ts`.
9. **Task text claims** about every world (for example "the blossom is straight ahead"): add a check
   to `tests/golden/level-descriptions.test.ts`.
10. **Translate** the new texts: `pnpm i18n:content template <dir>` writes them, translate them with
    the terms of `en.json`, then `pnpm i18n:content apply <dir>`. A changed German text shows up as
    stale the same way.
11. **Run** `pnpm spec:check` and `pnpm test` (both are part of `pnpm check`), then check the level in
    the app in both languages: path map, introduction, help, completion dialog.

Changing the success rules of an existing built-in level (worlds, criteria, step limits, words,
`maxActionsPerRule`)
requires a new `revision` and a reference automaton for it, so stored progress of the old revision is
not counted for the new rules (PD-004).
