# Release notes

The app is in German and, since PD-066, in English. UI labels are quoted exactly as they appear in the German app, with the English wording in parentheses on first use.

## Unreleased

Nothing yet.

## 1.0.0-rc.2 (2026-12-09)

The second release candidate, with a new `pandomat-web.zip` on GitHub. It brings everything since the first download: Pandomat in English, three more learning paths, many new levels and the garden in several looks. Progress from `1.0.0-rc.1` stays.

### Calculating with bamboo, and nineteen new puzzles (2026-12-09)
- **New chapter „Rechnen mit Bambus“** (calculating with bamboo, PD-102) in path 1, before „Labyrinthe“. The panda can't count, so the bamboo counts for it: copy a row two rows down, then plant below as many bamboos as grow on top. Puzzles: everyone moves up one, the bonsai keeps count, twice as many, half as many, three times plus one.
- **More bonsai puzzles:** „Punktlandung“ (push the bonsai exactly onto the first bamboo), „Bonsai an den Felsen“ (right up to a rock it hides) and „Bonsai-Kolonne“ (a row of bonsais, three squares each).
- **Path 1 also gets** „Schnitzeljagd“ (a treasure trail of rocks) and „Genau in der Mitte“ (stop halfway between two bamboos).
- **More colored beds:** „Gold nach oben, Grün nach unten“ (a new main level), „Die Waage“ (the scales), „Punkte auszahlen“ (paying out points) and two gold hunts in mazes. „Wörter und Sprachen“ gets „Gleich viele Wechsel“.
- **Path 3:** „Läufe wie Kaninchen“ (2, 3, 5, 8 … runs), „Eine Sorte fehlt“ with its state table „Was kann noch fehlen?“, and „Ja und Nein tauschen?“.
- Path 1 now has 58 levels, path 2 34, path 3 43.

### New goal for your own levels (2026-12-09)
- **„Kein Bambus auf Feld“** (no bamboo on square, ADR-149): a test world can now ask for a square to stay empty. Unmet, the result names it: „Auf Feld (3 | 2) soll kein Bambus wachsen.“ (no bamboo should grow on square (3 | 2)).

### „Die Bambusspur“ (2026-12-09)
- **„Die goldene Spur“ is now „Die Bambusspur“** (PD-101): a trail of green bamboo in „Labyrinthe“, right after „An der Wand entlang“. The colors only doubled rules. The hard part stays: you harvest the trail behind you, so going back tells you nothing.

### Thirteen new puzzles (2026-12-09)
- **Puzzles for paths 1 to 3** (PD-100): thirteen optional „Knobel“ levels that need an idea, not a big automaton. Nothing new to learn, and no existing level changes.
- **More bonsai pushing in path 1:** „Bonsais einparken“ (park two bonsais; one way leads across the edge), „Unter welchem Bonsai?“ (look under every bonsai), „Die falsche Lücke“ (a bonsai in the rock row is no gap) and „Bonsai-Weltreise“ (push a bonsai once round the world).
- **Path 2:** „Hin und her mit zwei Zuständen“ (the rocks help you remember) and „Keine einsame Lücke“.
- **More colored beds:** „Immer im Kreis“, „Goldene Punkte“ (green scores one point, golden two), „Gold zwischen Grün“ and „Der Farbrahmen“.
- **Path 3:** „Vorn und hinten abschneiden“ and „Es darf etwas fehlen“ – where the jumps lead decides what may be missing.

### Path 3: review (2026-12-09)
- **No main level needs a puzzle** (PD-099): „Wohin ohne Lesen?“ says which words its automaton takes – pieces „Bambus, Lücke“ – instead of pointing to the puzzle „Immer wieder von vorn“. Path 4 points to „Wohin ohne Lesen?“ as well.
- **Two tables, two names:** „Sprünge in der Tabelle“ is now **„Zustandstabelle mit Sprüngen“**, and its introduction explains how it differs from „Die Sprungtabelle“. „Die Zustandstabelle“ in „Mehrere Läufe“ is now **„Die Tabelle allein“** (the table on your own).
- **Terms when you first need them:** „Lauf-Tabelle“ in „Mitlaufen“, „Selbst wählen“ in „Gibt es einen Lauf zum Ja?“. The recap of „Sprünge entfernen“ names the jump table.
- **Fixed:** a hint of „Ohne Sprünge“ said A was a Ja-state already; „Hintereinander ohne Sprünge“ has a new introduction, „Die Sprungtabelle im Kopf“.

### Path 3: clearer jumps (2026-12-08)
- **Runs in a table** (PD-097): „Finde einen Lauf zum Ja“, „Finde alle Läufe“ and „Wo springt der Lauf?“ no longer judge the debugger. You write each run into the Lauf-Tabelle step by step – „Liest Bambus, weiter mit:“, „Springt ohne Lesen nach:“, „Hört auf“ – and „Prüfen“ names a step the automaton cannot take. The debugger opens once you are done.
- **„Wo springt der Lauf?“** uses the automaton for „Erst Lücken, dann Bambus“ you already know, with a new introduction „Der Sprung ist eine Wahl“ (the jump is a choice).
- **Only jumps in „Entweder – oder“** (either – or, PD-096): there and in „Erst das eine, dann das andere“ you may only add jumps; reading rules, new states and Ja/Nein are locked. „Level erstellen“ offers „Sprünge“ (jumps) among the allowed changes.
- **„Start“ goes on after a choice:** with „Selbst wählen“ the run plays on by itself once you picked the next step.
- **„Lauf-Tabelle“ always in the control row**, also for automata with several runs.
- **„Wohin ohne Lesen?“** follows the automaton from „Immer wieder von vorn“, whose jump leads back to the start, with the new introduction „Zurück zum Start“ (back to the start).
- **New level „Die Sprungtabelle“** (the jump table, PD-098) before „Ohne Sprünge“: one row per state – where a run gets without reading, where the rules of those states lead, and Ja or Nein. „Ohne Sprünge“ then shows that table beside the task, with a shorter introduction and an example run. Path 3 now has 37 levels.

### Path 3: one automaton, and tables before converting (2026-12-08)
- **The same automaton throughout the chapter** (PD-093): „Alle Läufe auf einmal“ and „Mengen in der Tabelle“ now also use the automaton for „Das vorletzte Zeichen ist ein Bambus“ (A, B and C), instead of switching to a smaller one in between.
- **„Mengen in der Tabelle“** fills in the first row of its state table with a guide; „Die Zustandstabelle“ is the same table on your own.
- **No pen and paper for converting** (PD-094): „Erst die Tabelle“ and „Kein Zustand in der Tabelle“ let you fill in the table of the next automaton first; „Selbst umwandeln“ and „Die leere Menge“ then show your table beside the task. Path 3 now has 36 levels.
- **Bamboo first in every state table** (PD-095): the columns read „Mit Bambus | Mit Lücke“, like the rules of your program.

### Path 3: gentler jumps (2026-12-08)
- **Follow a jump before you build one** (PD-092): „Mitlaufen mit Sprung“ opens „Sprünge ohne Lesen“. The introduction adds what jumps are for and that a jump puts a game piece down at once.
- **„Wo springt der Lauf?“** (where does the run jump?): play every run of the automaton for two pieces one after the other – the jump comes early, late or not at all.
- **„Wohin ohne Lesen?“ is now „Mitlaufen“** instead of a quiz.
- **Smaller steps to remove jumps:** „Regeln wandern“ (rules move) is almost done, and „Entweder – oder ohne Sprünge“ starts with the parts given. „Sprünge in der Tabelle“ (jumps in the table) fills in a state table with jumps before the puzzle.
- **„Lauf-Tabelle“ in the control row:** for automata with one next state per symbol the button sits next to the other debugger buttons, so the dock is one row shorter.
- Path 3 now has 34 levels.

### Path 3: a gentler start (2026-12-08)
- **New first chapter „Die Zustandstabelle“** (the state table, PD-091): first you follow the even/odd automaton in the Lauf-Tabelle („Mitlaufen“), then you fill in its state table – the guide does the first row with you. „Drei Tabellen“ explains rule table, Lauf-Tabelle and state table. A puzzle level builds an automaton from a given table.
- **„Finde alle Läufe“** comes right after „Finde einen Lauf zum Ja“; **„Gibt es einen Lauf zum Ja?“** also asks „Warum?“.
- **A small state table first:** „Mengen in der Tabelle“ (sets in the table) has two rows; „Die Zustandstabelle“ now ends „Mehrere Läufe“ instead of opening „Umwandeln“.
- **„Eine Regel fehlt“** opens „Mehrere Folgezustände“: add the one missing rule with „+ Regel“.
- **Introductions tell a story:** why guessing helps („Warum raten?“), and states as game pieces on the graph – „8 Läufe, aber nur zwei Steine“. Path 3 now has 30 levels in six chapters.

### Path 3: tools for a gentler start (2026-12-08)
- **„Die Zustandstabelle“ also for automata with one next state per symbol** (PD-087): every row is one state, and each cell takes one next state. A mistake at the end says, for example, „gerade ist kein Ja-Zustand. Also Nein.“
- **„Finde alle Läufe“** (find all runs, PD-088): with „Selbst wählen“ you play every run of a word – to Ja, to Nein, and those that stop early. The word list counts „1 von 3 Läufen gefunden“ until „Alle Läufe gefunden“.
- **„Warum Ja oder Nein?“** (PD-089): a new question for automata with several runs. You pick the reason of the answer among four – „Mindestens ein Lauf …“, „Jeder Lauf …“, „Ein Lauf … nicht …“, „Kein Lauf …“.
- **„Das kannst du jetzt“** (what you can do now, PD-090): after the last main level of each chapter of path 3, „Super, geschafft!“ sums up the chapter in two sentences and a small example; the Lernbuch keeps it under the chapter.
- **„Level erstellen“** offers all of them: „Zustandstabelle“ for any acceptor, „Alle Läufe finden lassen (auch die zum Nein)“ for „Lauf finden“, and the question „Warum Ja oder Nein?“.
- The levels that use the first three tools come with the next content update of path 3.

### Path 3: follow along in the table of runs (2026-12-08)
- **„Mitlaufen“ (follow along) instead of question levels.** In „Alle Läufe auf einmal“, „In welchen Zuständen?“ and „Wie viele Läufe?“ you fill in the „Lauf-Tabelle“ (table of runs) of the given automaton column by column – „Start | 1. Bambus | 2. Lücke | … | Am Ende“ – instead of answering questions you needed pen and paper for. Only the next column is open, and „Prüfen“ checks it (PD-085).
- **Mistakes name their rule.** „B fehlt: A geht mit Bambus nach B.“ or „C ist zu viel: C hat bei Lücke keine Regel.“ – also in „Die Zustandstabelle“.
- **„Zeig mir die Pfeile“** (show me the arrows) lights the arrows for the next symbol in the graph; a tap on a state in the graph ticks it.
- **Every acceptor has the Lauf-Tabelle** in the debugger, also with one next state per symbol (one row). **„Ganzer Lauf“** (whole run) shows the whole word at once and marks where the debugger stands; a tap on a column heading goes there (PD-086).
- **„Level erstellen“** offers „Mitlaufen“ for own acceptor levels; the words then take their verdict from the automaton.

### Paths 3 and 4 reviewed (2026-12-07)
- **Conversions check every word.** Where an automaton or a pattern stands beside the task, your automaton must say the same on every word, not only on the listed ones. If it differs somewhere, the result names the shortest such word, and „Dieses Wort ausprobieren“ puts it on the bed (PD-084).
- **Help that fits the task.** In path 3 and 4 levels, „Hilfe“ asks „Wie verfolge ich die Läufe?“, „Wie finde ich einen Lauf?“, „Wie fülle ich die Zustandstabelle aus?“ or, for patterns, how to read, compare and write them – instead of explaining sensors and „Stopp“. The rule card explains several next states and jumps.
- **Patterns speak of fitting.** Start banners, questions, the comparison and the debugger say „passt“ / „passt nicht“ for patterns; „Was ist neu?“ no longer promises an immediate „Nein“ where a missing rule only ends one run.
- **Clearer levels.** „Wohin ohne Lesen?“ asks five questions instead of seven; „Klammern“ compares „Lücke, (Bambus, Lücke) beliebig oft“ with „Lücke, Bambus, Lücke beliebig oft“, so the empty word no longer answers it; „Beliebig oft“ asks „Lücke, Bambus, Lücke, Bambus“; „Immer wieder Bambus, Lücke“ now comes before „Endet mit Lücke, Bambus“. Introductions say when a word fits at its end, that brackets also limit „oder“, and how the „oder“ construction fits the guide; many tasks and hints of paths 3 and 4 are clearer.

### Path 3: clearer start into several runs, and the state table (2026-12-07)
- **„Finde einen Lauf zum Ja“ (L64)** has one word and a step-by-step guide: where the debugger asks, why B fits only at the second-to-last symbol, and how „Schritt zurück“ helps. The task says what each state does (PD-082).
- **Found runs are kept.** Before, „Lauf zum Ja gefunden“ was lost when the app reloaded – on the iPhone this happens often between two words – and the level did not complete although every word was found.
- **„In welchen Zuständen?“ (L67)** asks four questions instead of eight.
- A guide that only reads along now ends with „Das war die Anleitung. Jetzt bist du dran!“ instead of saying that you built a program.
- **New level „Die Zustandstabelle“** (the state table, PD-083) right before „Aus Zustandsmengen werden Zustände“: you fill in where the runs are after Lücke and after Bambus, one row per set of states, and whether a Ja-state is in the set. „Prüfen“ marks each cell and adds a row for every new set you reached („Neue Zeile: A+B“), until the table is complete.
- **„Aus Zustandsmengen werden Zustände“ (L74)** then shows the finished table beside the task: each row becomes a state with the name of its row, and it says Ja if its row says Ja. The guide follows the rows. Path 3 now has 24 levels.
- **„Level erstellen“** offers the task „Zustandstabelle“ for own acceptor levels, and can show the automaton to convert as its state table. „Lauf finden“ can now take its automaton from a saved project too.

### iPhone: layout and new versions (2026-12-06)
- **The start page and the settings fit the iPhone again.** Safari sized them by „Dein Panda“ with all nine outfits in one row, so the page was wider than the screen and iOS zoomed it out; the header covered only part of the width. Now the outfits wrap as on other phones.
- **New versions arrive without reloading by hand.** An app added to the home screen looks for a new version whenever you come back to it (at most once a minute) and once an hour while it is open; then „Neue Version verfügbar – neu laden“ appears as before. Your work is still saved before the reload (ADR-137).

### Path 4 „Panda-Detektiv“: patterns (2026-12-06)
- **A fourth garden path** (PD-081) about **patterns** („Muster“ – regular expressions, the name appears only under „Mehr dazu“), the application of the jumps of path 3. Three chapters with 15 levels: **„Muster lesen“** (reading patterns: „Passt das Wort?“ for one operator at a time – one after the other, „oder“, „beliebig oft“ – then brackets, and two patterns compared), **„Muster schreiben“** (writing patterns for languages known from paths 2 and 3) and **„Aus Mustern werden Automaten“** (building the acceptor for a given pattern from blocks and jumps; the puzzle goes the other way).
- **Writing patterns** with large buttons or the keyboard; what is missing stands below the row in words while typing, and an unfinished pattern cannot be tested. A written pattern counts only if it fits exactly the language; otherwise the result names the shortest word where it differs, and „Dieses Wort ausprobieren“ puts it on the bed.
- **The pattern lights up while the panda reads:** the places the last symbol may have been, often several at once – the set of states of path 3, now on the pattern („Leuchtet: Stelle 2, Stelle 3“).
- **Patterns in the sandbox:** „Neues Muster mit Wort“ (new pattern with word) writes a pattern and tries it on a word; „Diese Wörter passen“ lists every word up to length 6 that fits, and a tap lays it into the bed. **„Automat bauen“** (build automaton) turns the pattern into an acceptor with jumps and opens it as a new project – only in the sandbox, never in a level.
- **Patterns in „Level erstellen“:** a build task can let learners write a pattern or show one beside the task; „Was passiert?“ and „Gleich oder verschieden?“ can show patterns instead of automata.
- The four path cards on „Lernen“ stand as two rows of two (on phones still one below the other).
- Path 4 is „Meisterklasse“ like path 3. The notice for a path opened too early now reads „Pfad n gehört zur Meisterklasse“ and asks for the path before it.

### Path 3 „Panda-Meister“: several runs (2026-12-06)
- **A third garden path** (PD-079) with two chapters and nine levels. **„Mehrere Läufe“** (several runs) introduces automata with two rules for one symbol in four steps: find a run to Ja yourself („Lauf finden“), say Ja or Nein by trying every run, read the „Lauf-Tabelle“ with all runs where two runs meet (with a guide), and follow all runs at once as a set of states. A word belongs to the language if at least one run ends in a Ja-state. **„Mehrere Folgezustände“** (several next states) lets you build such automata: the second-to-last symbol, „Bambus, Lücke, Bambus“, ending with „Lücke, Bambus“ and, as a puzzle, the third-to-last symbol.
- **Trying runs while answering:** in „Gibt es einen Lauf zum Ja?“ and „Alle Läufe auf einmal“ the debugger is open before „Prüfen“, because trying the runs is how to answer; the other view opens after „Prüfen“.
- Path 2 now ends with a note on path 3; the start page, the „Lernbuch“ and the map have a third part, and the card „Lernen“ on the start page and the text at the top of „Lernen“ speak of three garden paths.
- **„Umwandeln“ (converting)**, the third chapter of path 3: Mia's and Ben's automata say the same, so there is always an automaton with one rule per symbol. In four levels you build it from the given one, which stands read-only below the task („Gegebener Automat“): each set of states becomes a state „A+B“, the first time with a step-by-step guide, and the empty set becomes a trap. The puzzle level turns four states into eight.
- **„Sprünge ohne Lesen“ (jumps without reading)**, the fourth chapter of path 3: a jump switches the state without reading; at „+ Regel“ it is „— ohne Lesen“, in the graph a dashed arrow. The first level shows the jump step by step; then you glue two automata you know with jumps – to one start („Entweder – oder“) and one after the other („Erst das eine, dann das andere“) – and the puzzle level jumps back to the start.
- **„Sprünge entfernen“ (removing jumps)**, the fifth and last chapter of path 3: predict where the automaton is before it reads, then rebuild automata with jumps without them – „Springt A nach B, darf A alles, was B darf“ – first with a guide; a Ja-state can move over a jump. The puzzle level goes straight to one rule per symbol. Path 3 now has 23 levels in five chapters.
- **„Level erstellen“ (Create level)** offers the same for own acceptor levels: „Art des Automaten“ with several next states and jumps, the view of the runs at the start, a given automaton to convert beside a build task, and trying the runs while answering a prediction.
- The invitation to try a new view of the rules („Neu: „Mit Zeichen““) appears only at your own table, not a second time at the given automaton.
- **How hard is each path?** (PD-080) Every path card shows one to three bamboo stalks: „Einstieg“ (beginner), „Fortgeschritten“ (advanced), „Meisterklasse“ (master class). The card of path 3 says honestly that many people only learn this in the last years of school or at university, and that hard is normal there. Opening path 3 before path 2 is done shows a notice with „Zu Pfad 2“ and „Trotzdem anschauen“ – a word, not a lock. The guide for teachers and parents gives rough ages for each path.
- Screen readers no longer hear an empty „Zustand: .“ under the word before the first step; the line names the word and how much is read.

### Several runs in the sandbox (2026-12-06)
- **„Art des Automaten“ (Kind of automaton)** for a sandbox acceptor (PD-079): „Ein Folgezustand je Zeichen“ (one next state per symbol) as before, **„Mehrere Folgezustände“** (several next states) or **„Mehrere Folgezustände und Sprünge ohne Lesen“** (… and jumps without reading). With several next states „Ohne Falle“ applies; a word belongs to the language if at least one run ends in a Ja-state.
- **„+ Regel“ (+ Rule)** under each state adds one more rule for a symbol or a jump „— ohne Lesen“ (without reading). Each rule is a row of its own; „Kurz“ shows „bei Bambus → A und B“ and „Sprung → B“. In the graph a jump is a dashed arrow labelled „—“.
- **„Alle Läufe“ (All runs)** in the debugger follows every run at once: „Bambus gelesen: A → A und B. Zustände: A, B.“, states without a rule drop out, and after „Ja“ one run to Ja lights up. **„Selbst wählen“ (Choose yourself)** follows one run and asks at every choice „Weiter mit A oder B?“. The **„Lauf-Tabelle“** (table of runs) lists the runs you tried, or every run with the states per symbol.

### Two learning paths (2026-12-06)
- **Pfad 1 „Panda-Programme“ and Pfad 2 „Panda-Profi“** (PD-078): the learning path is now two paths, cut before „Eine Aktion pro Regel“. Path 1 runs from the first steps to the labyrinths, path 2 from one action per rule to words and colourful beds. Both are open; path 2 says „Am besten nach Pfad 1“. Two cards on „Lernen“ choose the map; each path counts its chapters and levels from 1. Nothing you solved is lost.
- **A clear ending:** after the last level of path 1 the panda celebrates the path, tells you about path 2 and takes you back to the start page with „Zur Startseite“. There the big button says „Pfad 2 beginnen“. „Weiterspielen“ stays in path 1 while a level there is open.
- **Lernbuch** in two parts, one per path. „Lernpfad zurücksetzen“ resets both paths.

### Panda outfits as pictures (2026-12-06)
- **„Dein Panda“ without names** (PD-077): the outfits are now just larger pictures. A screen reader and the tooltip say what each one shows, e.g. „Panda mit Blüte im Haar“ (panda with a blossom in its hair) instead of „Panda-Mädchen“.

### Three views of acceptor rules, and „Nein“ instead of a trap (2026-12-06)
- **„Mit Sensoren“, „Mit Zeichen“, „Kurz“** (With sensors, With symbols, Short; PD-076): „Regeln anzeigen“ above the table switches between three views of the same rules, in every view bamboo first, then „Lücke“, then the end of the word. „Irgendwo ein Bambus“ shows the sensors only, „Das erste Zeichen“ introduces „Mit Zeichen“, „Das letzte Zeichen“ introduces „Kurz“. A new view carries „neu“ and the panda invites you to try it; your choice stays. „⋯“ hides a view, the settings show it again. „Ausführlich“, „Als Standard verwenden“ and „Mehr Hilfe anzeigen“ are gone.
- **„Mit Falle“ / „Ohne Falle“ instead of four help stages:** with a trap, every rule and every end of word must be filled in. Without a trap (from „Nur Bambus“ on, introduced as „Nein statt Falle“) a rule can say **„✕ Nein (sofort)“**, and an open end of word means „Nein“. In the graph „Nein“ is a red dot with arrows; the debugger says „Regel sagt Nein. Das Wort gehört nicht dazu, der Rest wird nicht mehr gelesen.“ The level editor and the sandbox choose „Nein sagen: Mit Falle | Ohne Falle“.
- **„Ja-Zustand“ is a name now:** a state whose end of the word says Ja; the checkbox is gone. In „Gerade viele Bambusse“ and the levels after it an end of word that is still open is now an error, not No. Completed levels stay completed.
- **Tablets:** the rule table fits next to the task; the menu „⋯“ no longer opens under the word list.

### The first acceptor rules with sensors (2026-12-06)
- **„Auf Bambus“ and „Felsen vorne“** (On bamboo, Rock ahead; PD-075): in „Irgendwo ein Bambus“ and „Das erste Zeichen“ the view „Ausführlich“ is now exactly the table of every program – „ja | nein | Vorwärts“ on bamboo, „nein | nein | Vorwärts“ on a gap, and „egal | ja | keine“ with Ja or Nein when the rock is ahead and the word is over. Only the next state and the verdict are chosen. From „Das letzte Zeichen“ on, the table shows the symbol instead; its introduction shows both side by side.

### The start page names the version (2026-12-06)
- **Version, date and code of the state** (PD-074): small at the bottom of the start page and in „Einstellungen“ → „Hilfe“, e.g. „Version 1.0.0-rc.1 · Stand 05.12.2026 · 391db61“. So you can tell whether you see the newest state.

### Clearer start into words and languages (2026-12-05)
- **„Gehört das Wort dazu?“ (Does the word belong?)** in „Ja oder Nein? Von Hand“ (Yes or no? By hand) no longer shows an empty, "given" program with warnings, nor a debugger: there is no program in this level. The task line, the card „Deine Entscheidung“ (Your decision) and the help speak of judging words, not of reading a program.
- **„Lücke“ (gap) instead of „leer“ (empty)** (PD-070): a square without bamboo in a word is now a „Lücke“ everywhere, so „leer“ only names the empty word, which the word list spells out as „leeres Wort“ instead of „(leer)“. „Ja oder Nein? Von Hand“ explains both side by side.
- **Beds of soil and a flag** (PD-072): in the gardens of words every symbol lies on its own bed of soil in the grass, and a flag marks the end of the word. The empty word has no bed at all, so it can no longer be mistaken for a word of one gap. The faded copies at the garden edge are gone for beds. Word list and word bar use the same pictures.
- **Acceptor rules like every other program** (PD-073): the rules of an acceptor are now written out in full by default – one row per rule with „Zeichen“, the locked „Vorwärts“ and „Folgezustand“, plus a row „Wortende“. From „Das erste Zeichen“ on, „Regeln anzeigen: Ausführlich | Kurz“ switches to the shorter cards; „Als Standard verwenden“ or the settings („Darstellung“) keep the choice. The introduction of „Das erste Zeichen“ shows both side by side.
- **Word questions move on:** after answering „Gehört das Wort … zur Sprache?“ the next open question is selected and the garden shows its word, instead of still showing the word of the question before.
- **New order in „Wörter und Sprachen“ (Words and languages), one new thing per level:** after the bridge level „Ja oder Nein?“ (Yes or no?), „Ja oder Nein? Von Hand“ (new version) asks for the same language by hand and explains why the test gardens are now „Beispielwörter“ (example words). „Irgendwo ein Bambus“ (A bamboo somewhere) then builds that language as the first acceptor, so only the form of the rules is new; its introduction names the changes (a symbol instead of a sensor, „Vorwärts“ (Forward) fixed, an end-of-word rule instead of turning at the rock). „Das erste Zeichen“ (The first symbol), which needs two traps, follows after it.

### Decoration in patches, and more of it (2026-12-03)
- **Patches instead of plain chance** (PD-069): pebbles, moss, a meadow, petals under a cherry tree and ginkgo leaves each gather in their own part of the garden, with a few loose pebbles between them.
- **More decoration:** every level from „Wenig“ (a little) to „Sehr viel“ (lots) has more and larger pieces; „Sehr viel“ now really covers the ground.
- **No orange leaves** on the ground any more.
- **Grass, seedlings and moss stand upright** and only lean a little; pebbles and leaves still lie in any direction.
- **The start page garden** now has sand, shapes and decoration like the gardens in the app.

### Choose how varied the garden looks (2026-12-03)
- **„Garten“ in the settings** (PD-068): choose how many shapes of rocks and bonsais a level uses – from „Immer gleich“ (always the same) to „Alle Formen“ (all shapes) – and how much decoration lies on the ground, from „Keine“ (none) to „Sehr viel“ (lots). Bamboo may face either way. A small example garden shows the choice at once. As a start, rocks use up to three shapes per level and bonsais always the classic one.
- **More shapes:** a cairn and a rock with a fern; a cherry bonsai in blossom, an azalea and a ginkgo. On the ground also cherry blossoms, seedlings, ginkgo leaves and moss.
- **Decoration lies freely:** scattered, turned and of different sizes instead of in cell corners, so it never looks like a mark.

### A garden with more than one look (2026-12-03)
- **Sand instead of a checkerboard** (PD-067): the ground is sand with a fine grain, and each cell has its own slightly different tone. Here and there a pebble, a tuft of grass, a leaf, cherry-blossom petals or small flowers lie in a corner of a cell – only scenery, the panda walks over them.
- **Rocks and bonsais in several shapes:** besides the rock with moss there are a flat boulder, two stones and a tall rock; besides the bonsai in the terracotta pot there are a pine in a blue bowl and an autumn maple. All rocks stand on one line, and so do all bonsais. A pushed bonsai keeps its shape. For the panda and its sensors a rock is a rock and a bonsai is a bonsai.

### Pandomat in English (2026-12-02)
- **The whole app in English** (PD-066): buttons, messages, all 63 levels with their stories, hints and step-by-step guides, the introductions in the „Lernbuch“ (Handbook), the glossary and the learning path. The app starts in the browser's language – German for a German browser, English otherwise.
- **„Sprache · Language“** in „Einstellungen und Hilfe“ (Settings and help) switches between „Wie der Browser“ (Like the browser), „Deutsch“ and „English“ for the whole device. The app reloads; progress, programs and levels stay the same in both languages.

## 1.0.0-rc.1 – download package (2026-12-02)

The first public `pandomat-web.zip` on GitHub. Its version number stayed `1.0.0-rc.1`; it contains these changes on top of the first release candidate.

### Download and run without installing (2026-12-02)
- **Ready-made download** (ADR-127): every release on GitHub carries `pandomat-web.zip`. Unpack it and double-click `Pandomat starten (Windows).cmd` on Windows or `Pandomat starten (Mac, Linux).command` on a Mac: a small server starts on this computer and the browser opens Pandomat. Nothing to install on Windows; the Mac needs Python 3. Progress stays in the browser from version to version, because the address is always `http://localhost:8317`. The folder `app/` inside is the same app for a school web server.

### Resetting the learning path (2026-11-29)
- **A fresh start explains the guide again** (PD-065): after „Lernpfad zurücksetzen“ (reset the learning path) the slim guide bar shows its one-line explanation once more, like the tour, the program help and the introductions. The panda's outfit and „Mehr Hilfe anzeigen“ (show more help) stay as chosen, and the confirmation now says so: „Erhalten bleiben: deine Einstellungen wie das Aussehen deines Pandas, …“ (kept: your settings such as your panda's look, …).

### Quality round (2026-11-28)
- **„Baue weiter“ (keep building) remembers where your program came from:** when your program of the previous level was the same as the example program (for example with other state names), the level said „Übernommen aus …“ (taken over from …) the first time and „Dein Programm aus … fehlt noch“ (your program from … is still missing) after a reload. Now it says „Übernommen aus …“ every time.
- **German for screen readers in the diagram:** moving a state with the arrow keys was announced as „Zustand verschoben nach down“; now it is „Zustand nach unten verschoben“ (state moved down), and likewise for the other directions.
- **One full stop, not two:** in „Was passiert?“ (what happens?) the help „Warum stimmt meine Antwort nicht?“ (why is my answer wrong?) said „Deine Antwort war: Er hört nie auf.. Richtig ist: Er hält an..“. Now each sentence ends with one full stop.
- **No „NaN“ in the size dialog:** when a field of „Größe ändern …“ (change size) or „Neuer Garten …“ (new garden) was emptied, the dialog said „Der Garten ist NaN × 5 Felder groß“. Now it shows only „Erlaubt sind 3 bis 20 Felder je Seite.“ (3 to 20 cells per side are allowed), and „Übernehmen“ (apply) stays disabled as before.
- **No lost entries when the device is full:** a stored entry that the app cannot read is set aside under „Nicht lesbare Einträge“ (unreadable entries) in the settings instead of being used. If setting it aside failed, for example because the storage was full, the entry was deleted anyway. Now it stays where it is, and the app tries again at the next start.
- **No lost changes when saving fails:** switching the profile and „Neu laden“ (reload) for an update used to reload the app even when the latest changes could not be saved, and those changes were lost. Now the app stays open; switching the profile says „Deine letzten Änderungen ließen sich nicht speichern. Deshalb bleibt dieses Profil offen.“ (your latest changes could not be saved, so this profile stays open), and the header shows „Speichern fehlgeschlagen“ (saving failed) as before.

### UX round (2026-11-28)
The project owner reviewed ten prototypes and chose what stays (PD-052 to PD-064).
- **A calmer debugger bar** (PD-052): only the buttons, a short verdict and the step; field, rule, sensors and history are behind „Mehr“ (More). In a level the bar says what the level thinks of the run – „✓ Geschafft“ (done), „✗ Ziel nicht erreicht“ (goal not reached) or „✗ Fehler: Felsen im Weg“ (error: rock in the way) – and never shows a green tick when the goal was missed. The error message stands only in the red box below the garden, which scrolls into view by itself.
- **The table on phones** (PD-053): each rule takes two lines; the second says „→ weiter mit …“ (→ continue with …) and is always visible, also with many sensors.
- **„keine Aktion“ is gone from sight** (PD-054): an empty rule shows only the dashed tile „+ Aktion“; screen readers still hear „keine Aktion“ (no action). In the graph a rule without actions shows only its condition.
- **Clearer messages** (PD-055): a mistake is told from the panda's view, for example „Vor dem Panda liegt ein Felsen. Er kann nicht vorwärts gehen.“ (there is a rock in front of the panda; it cannot move forward); the cell is read only by screen readers. Unmet goals are counted and name their cells: „Noch nicht geschafft: Auf 2 Feldern fehlt noch Bambus: (1 | 1), (2 | 1).“ (not done yet: bamboo is still missing on 2 cells).
- **A sad panda** (PD-056): when the program stops but the goal was missed, the panda no longer jumps for joy. It hangs its head, sheds a tear, and a small rain cloud floats above it – in every outfit.
- **A level fits on one screen** (PD-057): on computers the garden is only as tall as the space allows, with the test button right below it. In the levels where you steer the panda yourself, the task is on the left and the garden with its buttons on the right; in „Was passiert?“ (what happens?) the questions stand beside the garden.
- **„Weiterspielen“ (continue playing)** (PD-058): a big button on the start page leads straight to the next level („Los geht's“ – let's go – the very first time). „Dein Panda“ (your panda) moved below „Lernen“ and „Sandbox“. The path map scrolls to the panda, and „Zu meinem Panda“ (to my panda) brings you back to it.
- **A quieter frame** (PD-059): the backup notice appears only in the settings and under „Projekte“ (projects); the save status is a small cloud; a level's origin and „Als eigenes Level kopieren“ (copy as own level) are behind „Mehr“ (⋯); on phones the navigation is behind „Menü“ (menu).
- **A slim guide** (PD-060): a step-by-step guide is a slim bar; the step stands in the blue bubble next to the button to press. „Hilfe ▾“ (help) opens the full help, „Kleiner ▴“ (smaller) folds it; the explanation is one line and comes only the first time. On phones and tablets the help opens as a sheet from the bottom.
- **A clearer graph** (PD-061): rule labels show „ja“/„nein“/„egal“ (yes/no/any) as coloured chips and the actions as the same tiles as in the table, without an arrow; labels no longer cover each other; the diagram uses the space it has, and „Ganzes Diagramm zeigen“ (show the whole diagram) shows everything.
- **A calmer sandbox** (PD-062): the tools are one row of pictures, the turn buttons say „Panda links drehen“ / „Panda rechts drehen“ (turn the panda left/right), undo and redo are small picture buttons, and „Raster anzeigen“, „Größe ändern …“, „Neuer Garten …“, „Garten exportieren“ and „Garten importieren“ are always in sight. The object list is for screen readers only.
- **Celebration** (PD-063): „Super, geschafft!“ appears once the panda has arrived, beside the garden instead of over it (at the bottom on phones), with your panda jumping among bamboo leaves and a line such as „12 von 63 Leveln geschafft“ (12 of 63 levels done).
- **Not green when another garden fails** (PD-064): if the chosen garden works but another one does not, the result is red and says „Noch nicht ganz!“ (not quite yet) instead of a green „Bestanden!“ (passed).

### After the first test with a ten-year-old (2026-11-27)
- **The demo is turned off** (PD-045): it was too fast, and at its end children could not see what had happened. Introductions, the task card and „Hilfe“ (help) no longer offer it; the step-by-step guide stays.
- **Clearer buttons when you steer the panda yourself:** every button keeps its full-size icon; before, some icons were squeezed small and „Bambus pflanzen“ (plant bamboo) had none.
- **No more „Objekte in diesem Garten“ (objects in this garden) below the garden:** children opened the list by accident. Screen readers still read it.
- **Numbered gardens:** with several gardens, every tab carries a number, and „Deine Vorhersage“ (your prediction) says before a question when it is about another garden, for example „Garten 2: „Felsen im Weg““.
- **„Was passiert?“ (What happens?) is shorter:** its rule has four actions instead of six. The level gets a new version.
- **Every case has its rule; „+ Regel“ (+ rule) is gone** (PD-046): children overlooked the button. Every state now has one rule for every case of its sensors – one without a sensor, two with one, four with two. A new rule does nothing and leads to „Stopp“ (stop). Ticking a sensor splits each rule into one per answer with the same actions; unticking it merges them again, so the program does the same as before. „egal“ (any) in a rule makes the rule for the other answer disappear. Rules are no longer deleted by hand. In the graph, a new arrow redirects a rule that does nothing yet. All step-by-step guides, the introductions and the glossary follow; the guides are much shorter. „Spiegelbild“ (Mirror image) gets a new version, because swapping its sensor now creates rules.
- **The first action looks like every further one:** an empty rule says „keine Aktion“ (no action) and offers „+ Aktion“ (+ action), which opens the same row of buttons as „+ weitere Aktion“ (+ another action). The buttons show the same icons as when you steer the panda yourself. (Since the UX round above, „keine Aktion“ is read only by screen readers.)
- **Introductions look like pages of a book** (PD-047): a white page with a blue margin on light blue, lined paper, so they are not mistaken for tasks. **The task stands out:** a strong green frame, a heading band with a flag and larger text.
- **Examples to watch** (PD-048): in the introductions the panda plays each example in a small garden, again and again, and the table shows the rule in use. „Selbst ausprobieren“ (Try it yourself) makes it editable, and every change plays at once. With „Bewegung reduzieren“ (Reduce motion) the examples wait for „Abspielen“ (Play).
- **Five more costumes** for the panda (PD-042): „Ballerina“, „Reisbauer“ (rice farmer), „Ritter“ (knight), „Fußball“ (football, with the 7 and a quiff) and „Lange Haare“ (long hair).
- **No extra „Alle Gärten testen“** (PD-051): when the chosen garden works, the app checks the other gardens by itself. Either the level is done, or the result names the garden that does not work yet, with a button to look at it.
- **A more compact table** (PD-050): „+ Aktion“ is a dashed tile right after the last action, the actions to choose from are tiles too, and every rule takes a single row.
- **Actions as tiles** (PD-050): the actions of a rule are tiles with a symbol, left to right. Tap one, then „nach links“, „nach rechts“, „ändern“ or „entfernen“ – one click each, and the tiles slide to their new place.
- **A failed step shows where it went wrong** (PD-049): the garden shows the panda where it got stuck and marks the cell; the table marks the rule with „hier ging es schief“ (here it went wrong) and the action with „ging nicht“ (did not work); the message says „Schritt 3, Regel 1 in „Zustand 1“, 6. Aktion „Vorwärts“: …“.
- **„Spiegelbild“** (mirror image): the task and the hints say to remove „Felsen links“ (rock left) first and then choose „Felsen rechts“ (rock right).
- **No missing rules in given programs** (PD-046): in „Der Bambus am Felsen“ (The bamboo at the rock) the wrong rule now exists and stops too early; „Ergänze: Zurück zum Bambus“ (Complete: back to the bamboo) starts with both rules of the second state, and its sensor may be changed.
- **„Zustandswechsel und der Graph“** (Change of state and the graph): the first example has two states, renaming is shown in three pictures, and the graph example switches to „Graph“ by itself.
- **Shorter introductions** (PD-048): each section shows one or two core sentences; the rest and the new terms are behind „Mehr lesen“ (Read more).
- **From buttons to a program:** the introduction „Dein erstes Programm“ (Your first program) shows the steering buttons next to the same action in a rule and says where the buttons went („Warum habe ich denn keine Knöpfe mehr?“ – why don't I have any buttons any more?). The task of „Bambus pflanzen“ says it too.

### Bamboo and outfits
- **The panda harvests bamboo instead of picking blossoms** (PD-041): feedback said boys aged 10 to 12 did not want to collect blossoms. The actions are now „Bambus ernten“ (Harvest bamboo) and „Bambus pflanzen“ (Plant bamboo), the sensors „Auf Bambus“ (On bamboo) and „Bambus?“ (Bamboo?) with the answers „keiner“ (none), „grün“ (green) and „golden“. Pink blossoms became green bamboo, white blossoms golden bamboo; the bamboo is drawn larger and bolder than the blossoms were. Every text – levels, introductions, glossary, help – was rewritten; level titles such as „Bambusreihe“ (Row of bamboo) or „Nur die goldenen“ (Only the golden ones) follow. Saved programs and files keep working.
- Four levels get a new version, because their given programs had state names in blossom grammar: „Ergänze: Zurück zum Bambus“ (Complete: back to the bamboo), „Der verflixte dritte Bambus“ (The tricky third bamboo), „Wie viele Schritte?“ (How many steps?) and „Gleich oder verschieden?“ (Same or different?). Learners who solved them see „Neue Version verfügbar – erneut lösen“ (New version available – solve again).
- **A new start page** (PD-044): at the top a small garden with the panda in your outfit, the name „Pandomat“ in two colours, the slogan „Wenn … dann … Panda!“ (If … then … panda!) and „Programmieren mit Automaten“ (Programming with automata). The objects appear one after the other, the panda bobs and the bamboo sways gently. The header shows the name in two colours as well. With „Bewegung reduzieren“ (Reduce motion) nothing moves.
- **A friendlier learning path** (PD-044): stone lanterns, pebbles, small ponds and cherry trees join the bushes, flowers and bamboo beside the way; on wide screens there is scenery in the margins too. The scenery is muted and never moves. The panda at the next station bobs gently, and the chapter titles use the new rounded font.
- **„Dein Panda“ (Your panda)** (PD-042): right on the start page (and in the settings) every profile chooses an outfit – „Klassisch“ (classic), „Ninja“, „Karate“ or „Panda-Mädchen“ (panda girl, with a cherry blossom at the ear). The panda wears it in the garden, on the path map, on the task card and in the introductions; nothing else changes, and all outfits are there from the start.

### Programming
- **Several actions in one rule** (PD-011, ADR-091): a rule can again do up to 20 actions in a row; together they count as one step. In the table and in the graph's detail panel every action has its own choice, top to bottom; „+ weitere Aktion“ (+ another action) opens buttons, and every tap appends one action – also the same one again – until „Fertig“ (Done); „– entfernen –“ (– remove –) takes one out. The next state („Folgezustand“) stands on the line of the last action, because all actions run before the panda changes state. Programs get shorter: „Kehrtwende“ (U-turn) now needs one state instead of five, „Um den Felsen herum“ (Around the rock) one instead of eight.
- **„Auf Blüte“ (On blossom) and „Blüte?“ (Blossom?) exclude each other** (PD-033, ADR-092): both ask about the blossom under the panda, so a state uses only one of them. The other one is locked, with a short note. Before, a state with both could be saved, but was moved to the quarantine on the next start.
- **Bug fixed – adding actions** (tester feedback #7, ADR-103): choosing an action in the old add choice could leave it grey and unselected, especially when the same action was chosen again on a tablet. The add choice is now the button row described above.
- **The missing-rule warning names the case** (ADR-103): „Eine Regel fehlt“ (A rule is missing) – „Was soll der Panda in „Zustand 1“ tun bei „Felsen vorne: ja · Auf Blüte: nein“? Dafür fehlt eine Regel.“ (What should the panda do in „Zustand 1“ when …? A rule is missing for that.), plus how many more cases are missing; it no longer speaks of „Kombinationen“ (combinations).
- **The app always stays light** (ADR-103): on a tablet in dark mode the state diagram no longer turns black.

### Learning
- **New chapter 8 „Eine Aktion pro Regel“ (One action per rule)** (PD-032) before „Wörter und Sprachen“ (Words and languages): „Kehrtwende“, „Blütenreihe“ (Row of blossoms), „Hin und her“ (Back and forth) and, as a puzzle, „Um den Felsen herum“ again, but each rule may do only one action. The introduction „Ein Schritt, eine Aktion“ (One step, one action) shows how „In Einzelschritte aufteilen“ (Split into single steps) turns an action sequence into a chain of states, and that both kinds of automata are equally powerful. New glossary terms „Eine Aktion pro Regel“ and „Gleich mächtig“ (Equally powerful).
- **New kinds of tasks** (PD-034): „Was passiert?“ (What happens?) asks what a given program will do before it runs – where the panda ends, where it faces, whether it stops at all, the state after a step or the number of steps; „Ja oder Nein? Von Hand“ (Yes or no? By hand) judges words without an automaton. „Das Loch in der Reihe“ (The hole in the row) and „Die verflixte dritte Blüte“ (The tricky third blossom) give a program with a bug to find. „Ergänze: Zurück zur Blüte“ (Complete: back to the blossom) gives half a program with a locked state. „Spiegelbild“ (Mirror image), „Kehrtwende in Einzelschritten“ (U-turn in single steps) and „Ungerade viele Blüten“ (An odd number of blossoms) build on the learner's program of an earlier level; in „Kehrtwende in Einzelschritten“ the chain is built by hand. The puzzle „Gleich oder verschieden?“ (Same or different?) compares two acceptors. Each new kind of task has an introduction; new glossary terms „Vorhersage“ (Prediction), „Endlosschleife“ (Infinite loop), „Fehler im Programm“ (Bug in the program), „gesperrt“ (locked) and „gleichwertig“ (equivalent).
- **How the new tasks work:** all questions of a „Was passiert?“ level stand on one card; „Prüfen“ (Check) checks them all once every question has an answer, and only then does the run play. Wrong answers are marked „Noch nicht richtig.“ (Not right yet.) without giving the solution away. „Ich weiß es nicht – zeig es mir“ (I don't know – show me) plays the run for the whole card. End cells are chosen by tapping the cell in the garden – no coordinates; by keyboard with „Feld im Garten wählen“ (Choose a cell in the garden), arrow keys and Enter. Given programs are read-only; locked parts show a lock and „gesperrt“ (locked); changed cells get a „geändert“ (changed) badge. „Baue weiter“ (Build on it) levels say where the program came from and offer „Mit dem Beispielprogramm neu beginnen“ (Restart with the example program). An icon on the path map names the kind of task. „Hört nie auf“ (never stops) is only accepted when the run provably repeats (ADR-098).
- The learning path now has **63 levels in 10 chapters** and 36 introductions (before the task types: 53 levels, 30 introductions). „Spiegelbild“ and „Kehrtwende in Einzelschritten“ have a new revision and difficulty 2 instead of 3. The guide level „Anleitung: Zwei Schritte“ (Guide: Two steps) builds one rule with two actions; adding and renaming states is now introduced with the change of state in „Anleitung: Die zweite Blüte“ (Guide: The second blossom).
- Difficulties follow the scale again (ADR-074): „Bonsai schieben“ (Pushing a bonsai) 1, „Kehrtwende“ 2, „Blütenreihe“ 1, „Einmal rundherum“ (Once around) 4, „Nur die weißen“ (Only the white ones) 2.
- The first program introduction and the help text name the „Hilfe“ (Help) button instead of the former „Was muss ich jetzt tun?“; guide tips no longer say the guide is at the top.
- **Completion dialog:** „Weiter mit …“ (Continue with …) has the focus, so pressing Enter no longer triggers „Nochmal allein versuchen“ (Try again alone), which clears the program. The main path comes first; a puzzle level that branches off is suggested below in „Abzweigung zum Knobeln“ (Branch for puzzling) as optional and harder, and „Nochmal allein versuchen“ is marked „Freiwillig“ (Optional) (PD-035).
- **„Garten“ instead of „Welt“** (PD-038): the app says garden instead of world everywhere – „Alle Gärten testen“ (Test all gardens), „Hauptgarten“ (Main garden), „Testgarten 2“ (Test garden 2), messages, lessons and glossary. Renamed test gardens are no new level version (ADR-106).
- **Screen directions** (PD-036): the panda's facing is named as on the screen – „nach oben/rechts/unten/links“ (up/right/down/left), with arrows – instead of compass points. Lessons and glossary explain that „Links drehen“ (Turn left) and the side sensors mean the panda's own left and right.
- **Introduction or task?** (PD-035): introductions say „Einführung“ (Introduction) – read and try, nothing is checked; levels say „Aufgabe · Level n“ (Task · level n) or „Knobel-Aufgabe · freiwillig und schwerer“ (Puzzle task · optional and harder). The path map has a key for its three kinds of station. Pictures of buttons in introductions no longer look like buttons.
- **The task always stands above the garden**, on every screen and in every level; a new page always opens at its top (PD-035).
- **Guide and demo are optional** (PD-035): every introduction offers „Ich probiere es gleich selbst“ (I'll try it right away); a guide can be hidden with „Anleitung ausblenden“ (Hide guide) and brought back with „Anleitung zeigen“ (Show guide). On tablets the step text no longer covers the table. The demo says that you then build the same program yourself, and its end with „Jetzt selbst probieren“ (Now try it yourself) appears below the garden where you watched it.
- **Levels after the tester feedback** (PD-037): the first program levels have one garden each, and test gardens are introduced with the first sensor in „Anleitung: Bis zum Felsen“ (Guide: To the rock); levels with one garden have no „Alle Gärten testen“. „Bis zur Blüte schieben“ (Push to the blossom) is harder and brings back turning around. „Die versteckte Blüte“ (The hidden blossom) has no „Auf Blüte“ (On blossom), so the new sensor „Bonsai vorne“ (Bonsai ahead) is really needed. „Mehrere Blüten“ (Several blossoms) is now „Die Blüte am Felsen“ (The blossom at the rock), a „Finde den Fehler“ (Find the bug) level solved with the debugger and „egal“ (any), which its introduction lets you try. „Anleitung: Die zweite Blüte“ and „Ergänze: Zurück zur Blüte“ really need their second state; „Blüte zum Bonsai bringen“ (Bring a blossom to the bonsai) now checks that the blossom is picked up. 11 built-in levels have a new revision, so earlier completions show „Neue Version verfügbar – erneut lösen“ (New version available – solve again).

- **Bug fixed – introductions on narrow phones:** with a wide font or a larger font size, a long word in the title (for example „Zustandswechsel“) pushed the panda beside it off the screen and the page could be moved sideways. Long words are now hyphenated.

### Creating levels
- **„Art der Aufgabe“ (Kind of task)** (PD-034): own levels can be predict, find-the-bug, complete, build-on-it and comparison levels. Given programs are taken over from saved projects; allowed changes, locked states, „Höchstens so viele Zustände“ (At most this many states) and „„In Einzelschritte aufteilen“ anbieten“ (Offer „Split into single steps“) are options; questions and comparisons show their computed answer live. New optional fields `task`, `start`, `locks`, `maxStates` and `offerSplit` in level files and `start`, `answers` in projects (schema version 1).
- **„Nur eine Aktion pro Regel (Aktionsfolgen werden zu Zustandsketten)“** (Only one action per rule (action sequences become chains of states)): a checkbox for program levels. The rule travels with the level file (new optional field `maxActionsPerRule`, schema version 1).
- **„Sensoren in diesem Level“ (Sensors in this level)** (PD-037, ADR-105): own program levels can withhold sensors; a program that uses a missing sensor does not start and names it (`SENSOR_NOT_AVAILABLE`, new optional field `allowedSensors`, schema version 1).
- **Bug fixed:** after „Frühere Version wiederherstellen“ (Restore earlier version), an import that replaced the level, a change of the solution type, or deleting and re-adding a test world, the test world editor could show the old world and write it back on the next edit.

### Debugger
- In „Was passiert?“ (What happens?) levels the debugger appears only after „Prüfen“ (Check) or „Ich weiß es nicht – zeig es mir“ (I don't know – show me).
- **Changing the program or the garden during a test resets the debugger** (ADR-103): the run is discarded, the debugger says „Programm oder Garten geändert: Der Debugger fängt wieder von vorn an.“ (Program or garden changed: the debugger starts over.), and the next test uses the changed program. The „Veraltet“ (stale) run is gone.
- **Several actions are played one after another** (ADR-103): a rule with three actions takes as long as three single actions; it is still one step, and „Einzelschritt“ (Single step) runs the whole rule. With „Bewegung reduzieren“ (Reduce motion) the actions appear one by one without gliding.
- **Steps without an action take no time** (ADR-108): a running test goes straight on to the next rule with an action, and the first step follows „Start“ at once; the debugger still lists every step, and „Einzelschritt“ (Single step) still stops after each one.
- **Bug fixed – paw trail:** in a rule with several moves all paw prints appeared at the start of the step, ahead of the panda; now each appears with its move (ADR-108).
- **Bug fixed – self-loops in the graph:** the label of a rule that leads back to its own state covered its loop; now the label stands above the loop, and further loops of the state arch around the labels inside them (ADR-107).
- **Bug fixed:** going back in the history to the last step of a finished run showed it as paused and offered „Einzelschritt“ (Single step) and „Start“; that caused errors after the stop, an extra step beyond the step limit, and lost the error message or verdict. The end of the run is now shown again as it was.

### Storage and safety
- **Rescue screen instead of a blank page** (ADR-093): if a page fails, „Hoppla, hier ist etwas schiefgegangen“ (Oops, something went wrong) appears with „Zur Startseite“ (To the start page), „Seite neu laden“ (Reload page) and „Backup exportieren“ (Export backup). If the app cannot start, a screen offers reloading.
- **Backup import never swaps a level program silently:** a program for a level that already has one in this profile is marked; „Vorhandenes behalten“ (Keep existing) is preselected, „Vorhandenes ersetzen“ (Replace existing) swaps it. Before, a backup from another device replaced the learner's program by default.
- **Bug fixed:** a level with the id `constructor` (or another name of a built-in JavaScript object property) made „Lernen“ and „Level erstellen“ blank and could not be deleted. Such files are now rejected on import, and stored records are moved to the quarantine (ADR-095).
- **Hosting under any path** (ADR-094): the build uses relative paths, so it also runs below a sub-path such as `/pandomat/` (checked by serving `dist/` there). Before, such a page stayed blank.

### Name
- **The app is now called „Pandomat“** (PD-043): panda + „Automat“ (automaton), shorter and easier to remember than the working title „Panda Garden“. The subtitle in the header reads „Programmieren mit Automaten“ (Programming with automata). An installed app shows the new name after its next update.
- **Testers start afresh:** stored data and file formats carry the new name, without a migration. After the update the app starts with an empty profile, and files exported before (`….pglevel.json`, `….pgbackup.json` and so on) can no longer be imported. Files are now called `….pmlevel.json`, `….pmbackup.json` and so on.

### License
- **Pandomat now has a license** (PD-039): the code is under MIT; levels, introductions, the learning book, the documentation and the game graphics are under CC BY 4.0 and may be reused and changed with attribution, for example on worksheets. The name and the app icon are reserved for the original; modified versions need their own.
- **Any web server will do** (PD-040): HTTPS and the unchanged files are enough; the security headers are recommended, not required, so hosts such as GitHub Pages work. Other pages, for example a learning platform, may embed the app. The hosting guide explains how a school hosts its own copy.

### Documentation
- **Concept** for adapting the theme to older children – bamboo instead of blossoms, or exchangeable themes such as a robot on Mars – with mock-ups: `docs/concepts/theme-options.md`. The owner chose bamboo (see „Bamboo and outfits“).

## After 1.0.0-rc.1 – Detailed introductions (2026-11-26)

- **Willkommen im Garten (Welcome to the garden)** (PD-019, ADR-049): the first introduction presents the panda, the garden, blossoms, rocks and bonsais, and explains every button.
- **Mini worlds:** in the first introductions you steer the panda yourself in a small garden.
- **Actions one at a time:** the first level has only „Vorwärts“ (Forward) and „Blüte aufheben“ (Pick up blossom). Putting down and turning are added later.
- **Every introduction motivates:** all introductions now have their own texts, not just terms.

## After 1.0.0-rc.1 – Learning book (2026-11-26)

- **Introductions on the path map** (PD-018, ADR-048): before every level with something new there is a book station. It turns blue once you have read it, and golden once all of its tasks are done. The level station leads straight into the level.
- **Learning book:** a new menu item shows all introductions for rereading. Below each introduction are its tasks with their status.
- **„Wie baue ich ein Programm?“ (How do I build a program?)** is now a question in „Hilfe“ (Help).
- **Trying again alone:** if you had a lot of help, the app suggests after solving that you try the level once more alone. The level stays solved.
- „Einführung starten“ (Start introduction) is now called „Rundgang: So funktioniert die Hilfe“ (Tour: How the help works).

## After 1.0.0-rc.1 – One help (2026-11-26)

- **One „Hilfe“ button** (PD-017, ADR-047) instead of „Tipp anzeigen“ (Show hint) and „Was muss ich jetzt tun?“ (What do I have to do now?). It asks what you need help with:
  - „Was muss ich nochmal tun?“ (What do I have to do again?) (the task in other words)
  - „Gib mir einen Tipp“ (Give me a hint)
  - „Ich komme gar nicht weiter“ (I'm completely stuck)
  - after a failure „Warum klappt es nicht?“ (Why doesn't it work?), after an error „Erkläre den Fehler“ (Explain the error)
- **Introduction:** at the end you choose between the demo, step by step with a guide, and trying it yourself right away.

## After 1.0.0-rc.1 – Introduction pages (2026-11-26)

- **Introduction before new levels** (PD-016, ADR-046): if a level brings new terms or controls, a separate page explains them beforehand. It contains examples to try out and small tasks „Probier es aus“ (Try it out). Then „Los geht's“ (Let's go) leads into the puzzle.
- **Newly introduced:** creating and renaming states, undo, the graph view, test worlds, „egal“ (any) and the debugger.
- **Step at the element:** in the demo, the guide and „Was muss ich jetzt tun?“, the yellow frame now says what to do instead of just „Hier!“ (Here!).

## After 1.0.0-rc.1 – Feedback from a test with a child (2026-11-26)

- **Sensors one at a time** (PD-015, ADR-045): the first program levels show no sensors. After that, each sensor is added in the level that introduces it under „Neu in diesem Level“ (New in this level).
- **Watching a demo:** where new terms come with a guide, the panda first builds and tests the program itself. Then you practice.
- **„Super, geschafft!“ (Great, you did it!):** after solving, a dialog leads straight to the next level.
- **Calmer help:** „Was muss ich jetzt tun?“ is a small button from the third program level on.
- **Table:** less text. „Zustand hinzufügen“ (Add state) is below the states, and for the next state there is „+ Neuer Zustand“ (+ New state).
- **Touch:** one finger on the world or the diagram scrolls the page; two fingers pan and zoom.

## After 1.0.0-rc.1 – Help while testing and restarting a level (2026-11-26)

- **Introduction:** in the first program level, „Was muss ich jetzt tun?“ opens by itself and explains itself; the separate introduction card is dropped (ADR-059).
- **Help while testing and debugging:** the help says what to do during a running, paused or failed test, and leads to „Einzelschritt“ (Single step) and „Alle Welten testen“ (Test all worlds).
- **Bug fixed:** if the program was changed during a test, an ineffective „Fortsetzen“ (Continue) was shown below the world. Now „… testen“ (Test …) appears again.
- **Restarting a level:** resets the program, results, hints, help and progress of a single level.
- **Bug fixed:** over `http` on the local network (for example `pnpm preview --host` on a tablet) the page stayed white, because `crypto.randomUUID` is missing there. IDs are now created without a secure context as well.
- **Program help** „So baust du ein Programm“ (How to build a program): now below the table and the graph, expanded only the first time, and with an X to collapse it (ADR-044).

## After 1.0.0-rc.1 – Profiles and starting over (2026-11-26)

- **Profiles** (PD-014, ADR-042): several children on one device, each with their own learning path, programs, projects and levels. The existing data forms the first profile „Mein Profil“ (My profile). Profiles have no password.
- **Resetting the learning path** in the settings: progress and level programs of the active profile are deleted; sandbox projects and custom levels are kept.

## After 1.0.0-rc.1 – Acceptors and guides (2026-11-26)

- **Acceptors, words and languages** (PD-012, ADR-040):
  - chapter 8 „Wörter und Sprachen“ (Words and languages) with 9 levels, chapter 9 „Bunte Beete“ (Colorful beds) with 5 levels
  - The panda reads a bed and says yes or no at the end.
  - Four help stages lead from „alles sichtbar“ (everything visible) to the classic DFA with a silent no.
  - New: example words, the word bar, „Eigenes Wort testen“ (Test your own word), „Mehr Hilfe anzeigen“ (Show more help) and „Fangzustand ergänzen“ (Add trap state).
  - The level editor and the sandbox support acceptors.
- **White blossoms and the sensor „Blüte?“ (Blossom?)** with the answers none, pink or white.
- **Step-by-step guides** (PD-013, ADR-041):
  - three guide levels that show every click, each followed by a similar task
  - „Was muss ich jetzt tun?“ in the first program levels
- Older files stay valid; new fields are optional (schema version 1).

## After 1.0.0-rc.1 – Feedback from the project owner (2026-11-26)

- **One action per rule** (PD-011, ADR-037): several actions in a row are built with several states. Older programs with several actions can still be opened; „In Einzelschritte aufteilen“ (Split into single steps) converts them with one click. *Reversed in „Unreleased“: rules may hold action sequences again; one action per rule is now a level rule (ADR-091).*
- **Unambiguous tasks:** all 32 levels checked. „Einmal rundherum“ (Once around) (new version) is now a corridor between rows of rocks with one blossom to collect; „Hin und her“ (Back and forth) (new version) has rock walls at the top and bottom; „Mehrere Blüten“ (Several blossoms) (new version) checks stopping in front of the rock; clearer texts in „Blüten pflanzen“ (Planting blossoms), „Eine Blüte vor dem Felsen“ (A blossom in front of the rock) and „Blüte zum Bonsai bringen“ (Bring a blossom to the bonsai).
- **The mouse wheel** scrolls the page also over the world and the state diagram; zoom with Ctrl (⌘) + mouse wheel, pinch or the magnifier buttons (ADR-038).
- **Debugger bar** at the bottom edge: world, program and debugger can be used at the same time; the program column follows the rule in use.
- **Learning path** as a garden path with stepping stones, sections already walked colored green, plants, and the panda at the next station.
- **Help „So baust du ein Programm“** and explanatory texts in the transition table.
- **Concept** for acceptors, words and languages: `docs/concepts/acceptors-and-languages.md` (document only, not implemented).

## 1.0.0-rc.1 – Web/PWA (2026-11-26)

First release candidate of the web version. Still missing until 1.0.0: ADR-036 and the final report (`docs/development/release-report-web.md`).

### Learning
- **32 built-in levels in 7 chapters**, as a garden path with optional puzzle branches. Difficulty 0 to 5: from direct control without a program up to mazes.
- Every level has:
  - a sentence from the panda
  - an exact task
  - graded hints
  - new technical terms with a child-friendly explanation („Neu: …“ (New: …)); all terms are in the glossary in the help
- **Testing:**
  - world by world with an animated run, adjustable speed, pause and stop
  - then „Alle Welten testen“
  - a large result banner and a finish with blossom confetti
- **Child-friendly feedback:**
  - „Autsch!“ (Ouch!) with the cause on errors, „Puh, das dauert zu lange!“ (Phew, this is taking too long!) at the step limit
  - reactions above the panda
  - a paw trail of the path walked
- **Guided introduction** in the first program level; progress per level revision.

### Programming
- Mealy automata with up to five sensors per state, editable as a **transition table** or a **state diagram** (one shared model, undo/redo).
- **Debugger** with single step forward and backward, history, sensor values and the last rule.
- **Sandbox** with a world editor (3 × 3 to 20 × 20, torus) and „Panda direkt steuern“ (Steer the panda directly).

### Custom levels and sharing
- **„Level erstellen“ (Create level)** for everyone, without signing in:
  - several test worlds, goals, step limits, hints
  - solution type program or direct control
  - a reference solution confirms solvability
- **Export/import** of worlds, levels, level packs and projects; **backup** of everything. Beforehand, a review overview shows every entry; nothing is silently overwritten.

### Storage, offline, security
- Automatic saving in the browser (IndexedDB) with the last five versions per project and level. Damaged entries go into a quarantine instead of being lost.
- Usable **offline** after the first load (PWA). New versions are offered, never forced.
- Strict Content Security Policy without `unsafe-eval`; imports are checked for size, depth, schema and semantics.
- No account, no cloud, no telemetry.

### Accessibility
- Keyboard operation, text description of the world, „Bewegung reduzieren“ (Reduce motion).
- axe without serious or critical violations in Chromium, Firefox and WebKit, on desktop, tablet and phone.

### Known limitations
- **Android** follows with M8; there is no Android build yet.
- A **manual pass** with a screen reader and keyboard only is pending.
- **Decorations** (lanterns, ponds …) are saved but not drawn yet.
- **Several open tabs** do not synchronize; per document, the last save wins.
- In Playwright's Firefox, the axe checking tool crashes on a level page after using select fields. This one check is skipped there (decision of the project owner).
