# Concept: Rule views instead of help stages for acceptors

**Status:** Draft for the project owner (2026-12-06). Direction accepted („Richtung passt“); the open questions in section 7 need answers before a PD and an ADR are written.
**Audience:** project owner (decision), future developers and coding agents (implementation).
**Scope:** Acceptors only (PD-012, ADR-040, ADR-081, ADR-132). No change to the engine's step semantics, to beds or to Mealy programs.

## 0. Summary

Today four **help stages** (`acceptorRules(stage)`, ADR-081) decide, per level, both how the rules of an acceptor are **written** and what an incomplete acceptor **means**. Learners cannot choose how much they see, and the owner does not want that choice hidden in the settings.

This concept splits the two:

1. **Three rule views, chosen in the level** above the table: „Mit Sensoren“ (with sensors), „Mit Zeichen“ (with symbols), „Kurz“ (short). The choice is remembered and belongs to the profile. A view can be hidden right there; hidden views come back in the settings.
2. **One rule per level for incomplete acceptors:** „Alles festlegen“ (decide everything) or „Weglassen heißt Nein“ (leaving out means No). It is part of the level, never of the view, so switching the view can never solve a level.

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

All three edit the one shared model through the same controls (AGENTS.md: table and graph are one model). A view never changes a run, a hash or a result.

| View | Per state | End of the word | Missing rule |
|---|---|---|---|
| **„Mit Sensoren“** | the table of every program (PD-075): „Sensoren: Auf Bambus, Felsen vorne – stehen fest“; one row per symbol, bamboo first: „ja \| nein \| Vorwärts \| Folgezustand“ | last rule „egal \| ja \| keine \| Ja/Nein“, marked „Wortende“ | „– fehlt noch“ (decide everything) or „fehlt → Nein“, faint (leaving out means No) |
| **„Mit Zeichen“** | „Sensor: Zeichen – steht fest“; one row per symbol: „Zeichen \| Folgezustand“, no „Vorwärts“ (it happens by itself) | row „Wortende \| Ja/Nein“ | as „Mit Sensoren“ |
| **„Kurz“** | one card, „bei Bambus → B“ | „Ende: Ja/Nein“; a Ja-state has the double border, as in the graph | „– fehlt noch“ (decide everything), nothing (leaving out means No) |

- With two kinds of bamboo, „Mit Sensoren“ uses „Bambus?“ (grün/golden/keiner), as in PD-075.
- **„Ja-Zustand“ becomes a name, not a control:** a state whose end of the word says Ja is a Ja-state, drawn with the double border in the graph and in „Kurz“. Today's checkbox „Ja-Zustand“ disappears; every view decides the end of the word with Ja/Nein.
- The graph stays a separate tab and shows the double border, „Ende: ?“ for an undecided state and the faint „→ Nein“ edges where leaving out means No.

## 3. Switching and hiding

```
Regeln anzeigen:  [Mit Sensoren] [Mit Zeichen] [Kurz]   ⋯
                                                        └ „„Mit Sensoren“ ausblenden“
```

- **The switch** stands above the acceptor table from „Das erste Zeichen“ (L34) on and everywhere off the path (sandbox, own levels). Before L34 only „Mit Sensoren“ exists, without a switch.
- **The choice sticks:** the view last chosen is shown in every acceptor level until the learner switches again. It belongs to the profile (like the old „Mehr Hilfe anzeigen“, ADR-081 → profile flags).
- **Hiding:** the menu „⋯“ next to the switch hides the current view. The last visible view cannot be hidden. With one view left the switch disappears and only the menu remains („Ansichten einblenden …“ jumps to the settings).
- **Settings,** „Darstellung“ → „Ansichten der Akzeptor-Regeln“: one checkbox per view to show it again. The settings no longer choose a standard.
- **A newly introduced view** is not switched to by force; the introduction of L34 shows all three and says where the switch is (question 7.3).

## 4. One rule per level for incomplete acceptors

| Level rule | Missing rule | Undecided end of word | Completing the level |
|---|---|---|---|
| **„Alles festlegen“** (L35–L38, L62, L43) | run error `NO_MATCHING_TRANSITION`, warning `ACCEPTOR_INCOMPLETE` | run error `UNDECIDED_AT_END_OF_WORD`, warning `END_OF_WORD_UNDECIDED` | all example words right **and** nothing open (`completeToFinish`) |
| **„Weglassen heißt Nein“** (L39 on) | silent No (`haltReason: 'noRule'`) | No | all example words right |

- `acceptorRules(stage)` becomes `acceptorRules(levelRule)` with two entries; it stays the only definition (AGENTS.md).
- Stage 3 levels (L37, L62, L38, L43) become „Alles festlegen“: an undecided end of word is then an error there, not No. Learners decide it with Ja/Nein like in every other view (question 7.4).
- The level editor and the sandbox replace the select „Hilfestufe“ with one checkbox „Fehlende Regeln heißen Nein“.

## 5. The learning path

| Level | Today (stage intro) | With views |
|---|---|---|
| L35 „Irgendwo ein Bambus“ | stage 1 | only „Mit Sensoren“; lesson as now (PD-075) |
| L34 „Das erste Zeichen“ | switch „Ausführlich \| Kurz“ | the switch with all three views; the figure shows one state three times; „Vorwärts geht von selbst“ moves here (concept `lesen-vorwaerts`) |
| L36 „Das letzte Zeichen“ | stage 2: „vorwärts“ disappears | no new rule; its lesson becomes a short one about the language, or none (question 7.5) |
| L37 „Gerade viele Bambusse“ | stage 3: checkbox „Ja-Zustand“ | the term „Ja-Zustand“ (double border) for a state whose end says Ja; the empty word as now |
| L38 „Keine zwei Lücken“ | trap state | unchanged |
| L39 „Nur Bambus“ | stage 4: „Das stille Nein“ | the level rule „Weglassen heißt Nein“, same lesson |

The box „Neu in diesem Level – Neue Hilfestufe in der Tabelle“ (`StageIntro`, ADR-046) becomes „Neu in diesem Level“ for the two real changes only: the switch (L34) and „Weglassen heißt Nein“ (L39).

## 6. What else changes

- **Level format:** `acceptor.stage` → `acceptor.omitted: 'decide' | 'meansNo'` (name open). Reading keeps accepting `stage`: `classic` → `meansNo`, every other stage → `decide`. Own levels, packs and projects stay readable; nothing is lost.
- **Revisions (ADR-055):** only the four stage-3 levels change meaning, and only for an undecided end of word. Proposal: no new revision, so no completion is invalidated (question 7.4).
- **Removed:** help stages in the UI (`acceptor.stage.*`, „Hilfestufe“ selects), „Mehr Hilfe anzeigen“, the standard choice „Ausführlich/Kurz“ and „Als Standard verwenden“ (PD-073 superseded in part), `StageIntro`'s before/after chips.
- **Records:** a new PD (views and level rule, superseding parts of PD-012, PD-073, PD-075) and a new ADR superseding ADR-081 and amending ADR-132; diagnostics catalog (`ACCEPTOR_INCOMPLETE`, `END_OF_WORD_UNDECIDED` „help stage 1–3/1–2“ → „Alles festlegen“); game semantics §7; user guide; glossary (`lesen-vorwaerts`, `akzeptierender-zustand`, `stilles-nein`, `kurze-schreibweise` → `regel-ansichten`).
- **Tests:** rule table, view store (choice, hiding, last view), migration of `stage`, path availability, every lesson of chapter 9, E2E in all projects.

## 7. Open questions for the owner

1. **Names** of the two level rules: „Alles festlegen“ / „Weglassen heißt Nein“?
2. **Missing rules in „Weglassen heißt Nein“:** show them faint as „fehlt → Nein“ in „Mit Sensoren“ and „Mit Zeichen“ (recommended: the verbose views make the implicit visible), or leave them out everywhere?
3. **A newly introduced view:** stay on the learner's view (recommended), or switch once to the new one?
4. **Stage-3 levels:** accept that an undecided end of word becomes an error there, without invalidating completions (recommended)?
5. **L36:** a short lesson about the language only, or no lesson?
6. **Hiding:** may „Mit Sensoren“ be hidden, too (recommended: yes, every view, but never the last one)?

The UI mock-up „Pandomat – Ansichten statt Hilfestufen“ shows sections 2 and 3.
