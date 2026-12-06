# Concept: Rule views instead of help stages for acceptors

**Status:** Accepted (2026-12-06) – recorded as PD-076 and implemented in ADR-133. The answers of both rounds are worked in (section 7); the open question of section 8 was answered by the owner („Wortende mit Nein starten, dann umsetzen“).
**Audience:** project owner (decision), future developers and coding agents (implementation).
**Scope:** Acceptors only (PD-012, ADR-040, ADR-081, ADR-132). No change to the engine's step semantics, to beds or to Mealy programs.

## 0. Summary

Today four **help stages** (`acceptorRules(stage)`, ADR-081) decide, per level, both how the rules of an acceptor are **written** and what an incomplete acceptor **means**. Learners cannot choose how much they see, and the owner does not want that choice hidden in the settings.

This concept splits the two:

1. **Three rule views, chosen in the level** above the table: „Mit Sensoren“ (with sensors), „Mit Zeichen“ (with symbols), „Kurz“ (short). They are introduced one by one on the learning path. The choice is remembered and belongs to the profile. A view can be hidden right there; hidden views come back only in the settings.
2. **One rule per level: „Mit Falle“ or „Ohne Falle“** (with or without a trap). Without a trap, „Nein“ can be chosen as the next state; with a trap it cannot, so a No needs a trap state. The rule is part of the level, never of the view, so switching the view can never solve a level.
3. **Every rule is always shown**, in every view and under both level rules. A rule is never "missing" and invisible: it is open („– fehlt noch“), leads to a state, or says „Nein“.

The four help stages, „Mehr Hilfe anzeigen“ (Show more help), the standard choice „Ausführlich/Kurz“ and „Als Standard verwenden“ go away.

## 1. What the help stages do today

| | Stage 1 `explicit` | Stage 2 `readsForward` | Stage 3 `acceptingStates` | Stage 4 `classic` |
|---|---|---|---|---|
| Levels | L35, L34 | L36 | L37, L62, L38, L43 | L39–L41, L63, L44–L46 |
| „Vorwärts“ shown | yes | – | – | – |
| Sensors „Auf Bambus“/„Felsen vorne“ (PD-075) | yes | – | – | – |
| End of word | rule „Ja / Nein / ?“ | rule „Ja / Nein / ?“ | switch „Ja-Zustand“ | switch „Ja-Zustand“ |
| Undecided end of word | run error | run error | means No | means No |
| Missing rule | run error, blocks completion | same | same | means No („stilles Nein“) |

The first three rows are **display**. The last two are **meaning**: they decide whether an acceptor with gaps is correct. Only the display can become a free choice.

## 2. The three views

All three edit the one shared model through the same controls (AGENTS.md: table and graph are one model). A view never changes a run, a hash or a result. **The rules stand in the same order in every view:** bamboo first, then the gap, then the end of the word (with two kinds of bamboo: grün, golden, Lücke).

| View | Per state | Rule 1, 2 (symbols) | End of the word |
|---|---|---|---|
| **„Mit Sensoren“** | „Sensoren: Auf Bambus, Felsen vorne – stehen fest“ | „ja \| nein \| Vorwärts \| Folgezustand“, „nein \| nein \| Vorwärts \| Folgezustand“ | „Regel 3“, marked „Wortende“: „egal \| ja \| keine \| Ja/Nein“ |
| **„Mit Zeichen“** | „Sensor: Zeichen – steht fest“ | „Bambus \| Folgezustand“, „Lücke \| Folgezustand“; no „Vorwärts“ (it happens by itself) | row „Wortende \| Ja/Nein“ |
| **„Kurz“** | one card per state | „bei Bambus → weiter mit B“ | „bei Wortende: Ende: Ja/Nein“; a Ja-state has the double border |

- **The next state** is chosen from the states, plus „✕ Nein (sofort)“ in levels „Ohne Falle“, set apart below a line (section 4a). An open rule shows „– fehlt noch“ (dashed, yellow) until it is chosen; in levels „Ohne Falle“ a rule is never open, it starts as „Nein“.
- **In the model** „Nein“ is exactly today's missing transition (silent No). Engine, hashes and equivalence checks do not change.
- With two kinds of bamboo, „Mit Sensoren“ uses „Bambus?“ (grün/golden/keiner), as in PD-075.
- **„Ja-Zustand“ becomes a name, not a control:** a state whose end of the word says Ja is a Ja-state, drawn with the double border in the graph and in „Kurz“. Today's checkbox „Ja-Zustand“ disappears; every view decides the end of the word with Ja/Nein.
- The graph stays a separate tab: double border for Ja-states, „Ende: ?“ for an open one, and arrows to a small red dot „Nein“ for the rules that say No (section 4a).

## 3. Switching, hiding, introducing

```
Regeln anzeigen:  [Mit Sensoren] [Mit Zeichen (neu)] [Kurz]   ⋯
                                                              ├ „Mit Sensoren“ ausblenden
                                                              └ Wieder einblenden: in den Einstellungen
```

- **Introduced one by one:** L35 has only „Mit Sensoren“ and no switch. L34 brings „Mit Zeichen“ (the switch appears with two buttons), L36 brings „Kurz“. Off the path (sandbox, own levels) all three are there.
- **A new view is not chosen by force.** Its button carries „neu“, and an invitation with the panda stands above the table: „Neu: „Mit Zeichen“ – Dieselben Regeln, kürzer …“ with „Ausprobieren“ and „Später“. Both disappear once the view has been tried; „Später“ hides the invitation, the badge stays until the first try.
- **The choice sticks:** the view last chosen is shown in every acceptor level until the learner switches again. It belongs to the profile.
- **Hiding:** the menu „⋯“ hides the current view. When only one view is left, the whole switch disappears, menu included; hidden views come back only in the settings.
- **Settings,** „Darstellung“ → „Ansichten der Akzeptor-Regeln“: one checkbox per view; the last checked one cannot be unchecked. The settings no longer choose a standard.

## 4. „Mit Falle“ and „Ohne Falle“

| Level rule | „Nein“ as next state | New rule starts as | Open end of word | Completing the level |
|---|---|---|---|---|
| **„Mit Falle“** (L35–L38, L62, L43) | not offered; a No needs a trap state | „– fehlt noch“: run error `NO_MATCHING_TRANSITION`, warning `ACCEPTOR_INCOMPLETE` | „? noch offen“: run error `UNDECIDED_AT_END_OF_WORD`, warning `END_OF_WORD_UNDECIDED` | all example words right **and** nothing open |
| **„Ohne Falle“** (L39 on) | offered | „Nein“ | shown and treated as „Nein“ | all example words right |

- `acceptorRules(stage)` becomes `acceptorRules(levelRule)` with two entries; it stays the only definition (AGENTS.md).
- Stage 3 levels (L37, L62, L38, L43) become „Mit Falle“: an open end of word is then an error there, not No. Completions are kept (answer 7.4).
- The level editor and the sandbox replace the select „Hilfestufe“ with the choice „Mit Falle / Ohne Falle“.

## 4a. „Nein“ is a trap that is already built in

Ja and Nein at the end of the word are the automaton's **answer**, not states; L35 already says so („lesen und am Ende Ja oder Nein sagen“). „Nein“ as a **next state**, however, is a hidden state: exactly a trap that is already built in. The only difference shows in a run: in a trap the panda reads the word to the end, with „Nein“ he stops at once. The answer is the same. This is what the names „Mit Falle“ (you build the trap, L38) and „Ohne Falle“ (the trap is built in and called „Nein“, L39) say.

- **Next-state list:** the states first, then a line, then „✕ Nein (sofort)“ – it must not look like a state.

  ```
  Suchen
  Gefunden
  ──────────
  ✕ Nein (sofort)
  ```

- **Graph:** „Nein“ is a small red dot with its name, no circle, with arrows to it; so the graph has the same shape as with a trap.
- **Debugger:** when a rule says No, „Regel sagt Nein. Das Wort gehört nicht dazu, der Rest wird nicht mehr gelesen.“
- **Introduction of L39 „Nein statt Falle“:** one paragraph („„Nein“ ist eine Falle, die schon eingebaut ist. … Bei „Nein“ hört er sofort auf. Die Antwort ist dieselbe.“) and a figure: the language of L39 with a trap and with „Nein“, as table and as graph. „Mehr dazu“ says that both automata are equivalent („gleichwertig“), which L63 „Gleich oder verschieden?“ takes up.
- There is **no „Ja“ as a next state**: it would accept a word without reading the rest and needs an explanation of its own; no language of the path needs it.

## 5. The learning path

| Level | Today | With views |
|---|---|---|
| L35 „Irgendwo ein Bambus“ | stage 1 | only „Mit Sensoren“; lesson as now (PD-075) |
| L34 „Das erste Zeichen“ | switch „Ausführlich \| Kurz“ | introduces „Mit Zeichen“: „Felsen vorne: ja“ becomes the row „Wortende“, „Vorwärts“ happens by itself (today's L36 figure `sensorsToSymbol` and concept `lesen-vorwaerts` move here) |
| L36 „Das letzte Zeichen“ | stage 2: „vorwärts“ disappears | introduces „Kurz“: one card per state (today's L34 figure, without the sensor half) |
| L37 „Gerade viele Bambusse“ | stage 3: checkbox „Ja-Zustand“ | the term „Ja-Zustand“ (double border) for a state whose end says Ja; the empty word as now |
| L38 „Keine zwei Lücken“ | trap state | unchanged: the trap is the only way to say No |
| L39 „Nur Bambus“ | stage 4: „Das stille Nein“ | „Ohne Falle“: „✕ Nein (sofort)“ as a next state; the lesson „Nein statt Falle“ (section 4a) |

The box „Neu in diesem Level – Neue Hilfestufe in der Tabelle“ (`StageIntro`, ADR-046) becomes „Neu in diesem Level“ for the real changes: a new view (L34, L36) and „Ohne Falle“ (L39).

## 6. What else changes

- **Level format:** *as implemented (ADR-133)* the stored field stays `acceptor.stage` with its four values, so no format, schema or fixture changes; `trapOfStage` reads it (`classic` → „Ohne Falle“, every other stage → „Mit Falle“) and `stageOfTrap` writes it. Own levels, packs and projects stay readable; nothing is lost.
- **Revisions (ADR-055):** no new revision; no completion is invalidated (answer 7.4).
- **Removed:** help stages in the UI (`acceptor.stage.*`, „Hilfestufe“ selects), „Mehr Hilfe anzeigen“, the standard choice „Ausführlich/Kurz“ and „Als Standard verwenden“ (PD-073 superseded in part), `StageIntro`'s before/after chips, the checkbox „Ja-Zustand“.
- **Records:** a new PD (views, „Mit/Ohne Falle“, superseding parts of PD-012, PD-073, PD-075) and a new ADR superseding ADR-081 and amending ADR-132; diagnostics catalog (`ACCEPTOR_INCOMPLETE`, `END_OF_WORD_UNDECIDED`: „help stage 1–3/1–2“ → „Mit Falle“); game semantics §7; user guide; glossary (`lesen-vorwaerts`, `akzeptierender-zustand`, `stilles-nein` → „Nein statt Falle“, `kurze-schreibweise` → the three views).
- **Tests:** rule table, view store (choice, hiding, last view, „neu“), migration of `stage`, path availability, every lesson of chapter 9, E2E in all projects.

## 7. Answers so far

| # | Question | Answer (2026-12-06) |
|---|---|---|
| 7.1 | Names of the level rule | „Mit Falle“ / „Ohne Falle“ |
| 7.2 | Rules that mean No | always shown; „Nein“ is a choice of next state (owner's proposal) |
| 7.3 | A newly introduced view | not chosen by force; „neu“ and an inviting picture |
| 7.4 | Stage-3 levels | open end of word becomes an error; completions are kept |
| 7.5 | Introducing the views | one by one: L34 „Mit Zeichen“, L36 „Kurz“ |
| 7.6 | Hiding | every view; with one left the whole switch disappears |
| 7.7 | Order of the rules | bamboo first, the same in every view |
| 7.8 | Explain „Nein“ as a hidden state? | yes, briefly: a trap that is already built in (section 4a) |
| 7.9 | „Nein“ in the graph | a red dot, no circle, with arrows (section 4a) |

## 8. Questions answered at the go

| # | Question | Answer (2026-12-06) |
|---|---|---|
| 8.1 | Ja/Nein at the end of the word in levels „Ohne Falle“ | starts as „Nein“, like the rules („Wortende mit Nein starten“) |

The UI mock-up „Pandomat – Ansichten statt Hilfestufen“ shows sections 2 to 4a, including a sketch of the L39 introduction.
