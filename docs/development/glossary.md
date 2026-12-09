# Glossary – terms in documentation, UI, and code

Binding mapping between the English terms used in the documentation, the German terms shown in the app, and the code identifiers. Code uses only the identifiers in the third column; the UI uses only the German terms in the second column (through i18n). Documentation uses the English terms in the first column.

| English term (docs) | German term (app/UI) | Code identifier | Notes |
|---|---|---|---|
| panda | Panda | `panda` | exactly one per world |
| outfit („Dein Panda“) | Kostüm, described as „Panda ohne Kostüm“, „Panda im Ninja-Anzug“, … | `PandaOutfit` (`classic`/`ninja`/`karate`/`girl`/`ballerina`/`farmer`/`knight`/`football`/`longhair`) | pictures without names, a preference of the profile (PD-042, PD-077) |
| blossom (shown as bamboo) | Bambus (der Bambus, plural „Bambusse“ when counted) | `blossom` / `blossoms` | never `flower`; the app says „Bambus“ since PD-041, before that „Blüte“ |
| rock | Felsen | `rock` / `rocks` | rigid |
| bonsai (in a pot) | Bonsai (im Kübel) | `bonsai` / `bonsais` | pushable; legacy alias `potFront` only on import |
| decoration | Dekoration | `decoration` | purely visual |
| world | Garten | `world` | grid with objects, file type `.pmworld.json`; the UI says „Garten“, never „Welt“ (PD-038) |
| cell | Feld, Zelle | `cell` | coordinate `{x, y}`, 0-based, (0,0) top left |
| facing direction (up/right/down/left on the screen) | Blickrichtung („nach oben“ / „nach rechts“ / „nach unten“ / „nach links“) | `direction` (`north`/`east`/`south`/`west`) | the UI names screen directions, never compass points (PD-036); turns and side sensors stay relative to the panda |
| torus, edge wrap | Torus, Randübergang | `topology: 'torus'`, `wrap` | |
| sensor | Sensor | `sensor` | `rockFront`, `rockLeft`, `rockRight`, `bonsaiFront`, `onBlossom`, `blossomKind` („Bambus?“, PD-012) |
| rock ahead / left / right | Felsen vorne / links / rechts | `rockFront` / `rockLeft` / `rockRight` | |
| bonsai ahead | Bonsai vorne | `bonsaiFront` | |
| on blossom | Auf Bambus | `onBlossom` | |
| blossom? (which kind) | Bambus? | `blossomKind` | `none` / `pink` / `white`, shown as „keiner“ / „grün“ / „golden“ |
| action | Aktion | `action` | `move`, `turnLeft`, `turnRight`, `pickBlossom`, `placeBlossom` |
| forward, turn left, turn right | Vorwärts, links drehen, rechts drehen | `move`, `turnLeft`, `turnRight` | |
| pick up / place blossom | Bambus ernten / pflanzen | `pickBlossom` / `placeBlossom` | |
| automaton, program | Automat, Programm | `automaton` | deterministic Mealy automaton |
| state | Zustand | `state` | normal state |
| start state | Startzustand | `startStateId` | |
| stop (stop state) | Stopp (Stop-Zustand) | `STOP` | reserved ID, no entry in `states[]` |
| active sensors of a state | Aktive Sensoren eines Zustands | `selectedSensors` | 0–5; never `onBlossom` with `blossomKind` (`exclusiveSensorOf`, PD-033) |
| rule (transition) | Übergang, Regel, Transition | `transition` | condition + 0–20 actions (PD-011) + next state |
| action sequence | Aktionsfolge | `actions[]` | runs in order as one step |
| one action per rule | Eine Aktion pro Regel | `maxActionsPerRule`, `ProgramRules`, `programRulesOf(level)` | level rule of program levels (PD-011, ADR-091) |
| sensors a level offers | Sensoren in diesem Level | `allowedSensors`, `ProgramRules.sensors` | level rule of program levels; another sensor is `SENSOR_NOT_AVAILABLE` (PD-037, ADR-105) |
| split into single steps | In Einzelschritte aufteilen | `splitActions` | turns an action sequence into a chain of helper states |
| equally powerful | Gleich mächtig | – | glossary term of the one-action chapter (PD-032) |
| prediction | Vorhersage | `task.type: 'predict'`, `expectedAnswer` | „Was passiert?“ levels (PD-034, ADR-098) |
| question | Frage | `Question` (`task.questions[]`) | the answer is computed, never stored; all questions on one card (ADR-104) |
| question being answered | – | `questionId` (`selectQuestion`, `pickQuestion`) | its world is shown; a tap on that world answers its cell question (ADR-104) |
| cell position (for children) | Feld N von links in Reihe M von oben | `cellPosition` | counted from 1; replaces coordinates in predict levels (PD-036) |
| start program | Startprogramm | `start` (`LevelStart`, `start.automaton`) | `purpose`: `fix` / `complete` / `continue` (ADR-096, ADR-097) |
| bug in the program | Fehler im Programm | `start.purpose: 'fix'` | glossary term of the first fix level |
| locked | gesperrt | `locks` (`EditLocks`: `editable`, `lockedStates`, `lockedRules`) | blocks completion, never a run (`LOCKED_PART_CHANGED`) |
| infinite loop | Endlosschleife | `cycle` (`runToCompletion(…, { detectCycles: true })`) | the outcome `neverStops` needs a proven cycle |
| equivalent | gleichwertig | `equivalent` (`acceptorsEquivalent`) | two acceptors with the same verdict on every word (ADR-099) |
| condition (yes / no / any) | Bedingung (ja / nein / egal) | `conditions` (`true` / `false` / `'any'`) | |
| next state | Folgezustand | `to` | |
| transition table | Übergangstabelle | `transitionTable` | a view, not a separate model |
| state diagram, graph | Zustandsdiagramm, Graph | `graph` | a view, not a separate model |
| step | Schritt | `step` | one executed transition (PD-005) |
| step limit | Schrittlimit | `maxSteps` | per test world |
| run | Lauf | `run` | simulation on snapshots |
| halted normally | Normal beendet | `haltedNormally` | |
| stopped by user | Manuell gestoppt | `stoppedByUser` | |
| error | Fehler | `error` | with diagnostic |
| step limit exceeded | Schrittlimit überschritten | `stepLimitExceeded` | |
| ready / running / paused | Bereit / Läuft / Pausiert | `ready` / `running` / `paused` | |
| discarded run | Programm oder Garten geändert | `discardRun`, `discarded` | a change of program or garden resets the debugger (ADR-103); replaces the former `stale` run |
| diagnostic, error, warning | Diagnose, Fehler, Warnung | `diagnostic`, `severity: 'error' \| 'warning'` | |
| snapshot | Momentaufnahme | `snapshot` | immutable |
| history (debugger) | Verlauf, Historie (Debugger) | `history` | ≠ undo history |
| undo / redo | Rückgängig / Wiederholen | `undo` / `redo` | editor only |
| level, task | Level, Aufgabe | `level` | `.pmlevel.json` |
| level revision | Levelrevision | `revision` | integer ≥ 1 |
| test world | Testgarten | `testCase` | contains `world`; its `name` is display text (ADR-106) |
| main world | Hauptgarten | `testCase` with `role: 'main'` | |
| additional world | Zusatzgarten | `testCase` with `role: 'additional'` | |
| required world | Pflichtgarten | `testCase` with `required: true` | |
| success criterion | Erfolgskriterium | `successCriteria.all[]` | |
| passed / failed / cancelled | Bestanden / Nicht bestanden / Abgebrochen | `pass` / `fail` / `cancelled` | result of a test world |
| reference solution | Referenzlösung | `referenceAutomaton` | mandatory only for built-in levels |
| solvability not confirmed | Lösbarkeit nicht bestätigt | `solvabilityUnconfirmed` | level status |
| built-in level | Eingebautes Level | `builtIn` | origin, never a file field |
| custom level | Eigenes Level | `custom` | ID `custom-<UUID>` |
| copy as custom level | Als eigenes Level kopieren | `copyAsCustomLevel` | sets `sourceLevel` |
| level pack | Levelpaket | `pack` | `.pmpack.json` |
| project | Projekt | `project` | `.pmproject.json` |
| backup | Sicherung (Backup) | `backup` | `.pmbackup.json` |
| learning progress | Lernfortschritt | `progress` | `notStarted` / `inProgress` / `completed` |
| Learn / Sandbox / Create level / Projects / Settings | Lernen / Sandbox / Level erstellen / Projekte / Einstellungen | `learn` / `sandbox` / `create` / `projects` / `settings` | navigation areas (ADR-024) |
| direct control of the panda | Panda direkt steuern | `directControl` | PD-009 |
| blossom kind | Bambussorte (grün / golden) | `BlossomKind` | `pink` = green (default, omitted in the format) / `white` = golden (PD-012, PD-041) |
| acceptor | Akzeptor | `kind: 'acceptor'` | DFA, ADR-040; with `nondeterminism` an NFA or ε-NFA (PD-079, ADR-135) |
| word / symbol / alphabet | Wort / Zeichen / Alphabet | `word` / `WordSymbol` / `alphabet` | symbols `none` / `pink` / `white`, shown as „Lücke“ (gap, PD-070) / „grün“ / „golden“; `none` is never called „leer“, which names only the empty word „leeres Wort“ |
| flower bed | Beet | `wordWorld(word)` | generated world of a word, never stored |
| example word, main word | Beispielwort, Hauptwort | `acceptor.words[]`, first word | instead of test worlds |
| yes state (accepting state) | Ja-Zustand (akzeptierender Zustand) | `accepting: true` | a name, not a control: double border in graph and „Kurz“; missing = still open („Mit Falle“) or No („Ohne Falle“) |
| end-of-word rule | Wortende-Regel | how `accepting` is shown in every view | no separate field |
| verdict | Urteil | `verdict` | `accept` / `reject` |
| end of word / rule says No | Wortende / „✕ Nein (sofort)“ | `haltReason: 'endOfWord'` / `'noRule'` | „Nein“ is a missing transition, „Ohne Falle“ only (PD-076) |
| level rule: with / without a trap | Nein sagen: Mit Falle / Ohne Falle | `AcceptorTrap` `'required'` / `'optional'`, `acceptorRules(trap)`; stored as `acceptor.stage` via `trapOfStage` / `stageOfTrap` | the former help stages; `classic` = without a trap (ADR-133) |
| several next states / jump without reading | Mehrere Folgezustände / Sprung ohne Lesen („— ohne Lesen“, „Sprung“) | `nondeterminism` `'nextStates'` / `'jumps'`, `rulesOf(context).nextStates` / `.jumps`, `isJump`, `addAcceptorRule` | always „Ohne Falle“; a jump reads nothing (`blossomKind: 'any'`, no action); „NEA“, „DEA“ and „ε“ only in „Mehr dazu“ (PD-079, ADR-135) |
| run of an acceptor | Lauf | `RunPath` (`runsOf`), `chosenStops`, `TriedRun` | one way through the automaton; a word belongs to the language if at least one run ends in a Ja-state (PD-079) |
| set of current states | „Zustände: A, C“ / „Kein Zustand mehr“ | `snapshot.stateIds`, `SetStep`, `haltReason: 'noStateLeft'` | „Alle Läufe“; program order (ADR-135) |
| run view | Selbst wählen / Alle Läufe | `RunView` `'choose'` / `'all'`, `acceptor.runView`, `setRunView`, `choose` | display of one run or of all runs; switching starts over (PD-079); `acceptor.tryRuns` opens the debugger while answering, in the start view only |
| given automaton | Gegebener Automat | `acceptor.given`, `givenContextOf`, `createGivenAutomaton`, `GivenAutomaton` | the automaton to convert, read-only below the task (PD-079, chapters 3 and 5 of path 3) |
| set of states, converting | Zustandsmenge, Umwandeln | DFA states named „A+B“; guide checks `stateName`, `symbolTarget`, `accepting` | each set of states of an NFA becomes one state of a DFA (PD-079) |
| state table | Zustandstabelle | `StateTable`, task `stateTable`, `acceptor.givenTable`, answer ids `r{row}-{symbol}` / `r{row}-end` | one row per reachable set of states: the set after each symbol and whether a Ja-state is in it – the subset construction by hand (PD-083); with one next state per symbol a row is one state (PD-087) |
| jump table | Sprungtabelle | `JumpTable`, task `stateTable` with `table: 'jumps'`, `acceptor.givenTable: 'jumps'`, answer ids `r{row}-reach` / `r{row}-{symbol}` / `r{row}-end` | one row per state of an automaton with jumps: what it reaches without reading, where the rules of those states lead per symbol, and Ja – each row a state of the automaton without jumps (PD-098) |
| table of runs | Lauf-Tabelle | `RunTable`, `allRuns`, `triedRows` | one row per run, one column per symbol read; every acceptor has it, one row with one next state per symbol (PD-086) |
| whole run | Ganzer Lauf | `RunTable` prop `whole`, `seek` | every column of the word at once, the current one marked; a column heading goes to its step (PD-086) |
| follow along | Mitlaufen | task `followRun`, `follow-run.ts`, `FollowRunCard`, answer ids `f-{word}-{column}` / `f-{word}-end`, `showRuns` | the learner fills in the Lauf-Tabelle of a given acceptor one column at a time, then says Ja or Nein (PD-085) |
| find a run | Lauf finden | `task.type: 'findRun'`, `run-entry.ts`, `runRowId` | a run to Ja per word, written into a table step by step (PD-079, PD-097) |
| find all runs | Finde alle Läufe | `findRun` with `all`, `wordRuns`, `runKeysOf` | every run of every word as a row of the table, also to Nein (PD-088, PD-097) |
| why yes or no | Warum Ja oder Nein? | question kind `why`, `WHY_ANSWERS` (`someYes`, `everyYes`, `someNotYes`, `noneYes`) | the learner picks the reason of a verdict; only „Mindestens ein Lauf …“ and „Kein Lauf …“ are ever right (PD-089) |
| chapter recap | Das kannst du jetzt | `Chapter.recap` (`text`, `example`), `chapterRecapAt`, `ChapterRecap` | what a chapter taught, in the completion dialog of its last main level and in the Lernbuch (PD-090) |
| pattern | Muster („Regulärer Ausdruck“ only in „Mehr dazu“) | `pattern` (stored letters `L`, `B`, `W` and `\| * ( )`), `PatternNode`, `parsePattern`, `patternTokens` | a short description of a language for acceptors (PD-081, ADR-136) |
| one after the other / or / any number of times / bracket | nacheinander / oder / beliebig oft (auch keinmal) / Klammer auf, Klammer zu | `seq` / `or` (`\|`) / `star` (`*`), `(` `)` | the four operators of a pattern; „beliebig oft“ includes no time at all |
| tile (of a pattern), place | Kachel, Stelle („1“, „2“ …) | `PatternTiles`, `tileState`, `litTiles` | one symbol of a pattern; while reading, the tiles the last symbol may have been light up (the states of the position automaton) |
| write a pattern | Muster schreiben | `acceptor.writePattern`, `PatternEditor`, `setPattern` | checked on the whole language; the shortest differing word is shown (PD-081) |
| given pattern | Gegebenes Muster | `acceptor.givenPattern` | shown read-only beside a build task (path 4, chapter 3) |
| build the automaton | Automat bauen | `blockAutomaton` | the automaton of a pattern built from blocks glued with jumps; sandbox only |
| rule views | Mit Sensoren / Mit Zeichen / Kurz | `RuleView` `'sensors'` / `'symbols'` / `'short'`, `ruleViews()` store, `shownViews`, `ruleViewsAt` | display only, never in a program or level; profile (PD-076, ADR-133) |
| trap state | Fangzustand | `addTrapState` | command only, no field |
| step-by-step guide / next step on request | Anleitung / Ich komme gar nicht weiter | `guide.mode: 'tutorial'` / `'onRequest'` | PD-013, ADR-041, ADR-047 |
| hide / show the guide | Anleitung ausblenden / Anleitung zeigen | `guideHidden`, `hideGuide` / `showGuide` | guide levels only, for the visit (PD-035, ADR-102) |
| guide step | Anleitungsschritt | `GuideStep` (`text`, `target`, `done`) | done as soon as the program shows it |
| learning path | Lernpfad | `LEARN_PATH` (`src/content/learn-path.ts`) | All chapters of both paths in order |
| path (of the learning path) | Pfad 1 „Panda-Programme“, Pfad 2 „Panda-Profi“, Pfad 3 „Panda-Meister“ | `LEARN_PATHS`, `LearnPath`, `pathOf` | PD-078, ADR-134; numbering per path |
| main path | Hauptweg | `nextMainLevel` | the numbered levels of the path (ADR-035) |
| bonus level, branch | Knobel-Level, Abzweigung | `optional: true` (`PathLevel`), `branchesOf` | optional and harder; branches off the main level before it |
| page kind | Einführung / Aufgabe | `PageKind` (`LevelPage.tsx`) | chip naming an introduction or a task (PD-035, ADR-102) |
| introduction (lesson page) | Einführung | `Lesson` (`src/core/lesson.ts`, `src/content/lessons.json`) | |
| demo | Vorführung | `DemoState` (`src/state/guide-demo.ts`) | `finished` once every step is done (ADR-102) |
| level editor | Level erstellen | `create` | navigation area |
| profile | Profil | `ProfileInfo` (`src/platform/profiles.ts`) | |
| rescue screen | Hoppla, hier ist etwas schiefgegangen | `ErrorBoundary`, `ErrorScreen` (`src/ui/ErrorBoundary.tsx`) | ADR-093 |
