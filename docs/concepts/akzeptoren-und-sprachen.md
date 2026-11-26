# Konzept: Akzeptoren, Wörter und Sprachen in Panda Garden

**Status: Konzept / Vorschlag. Nicht entschieden, nicht umgesetzt.** Stand: 26.11.2026.
**Zielgruppe:** Projektinhaber (Entscheidung), künftige Entwickler und Coding-Agenten (Umsetzung).
**Scope:** Erweiterung **über den v1-Scope hinaus**. ADR-003 lässt in v1 nur deterministische Mealy-Automaten zu. `docs/extension-points.md` verlangt für DEA-Ansichten einen eigenen Adapter. Vor jeder Umsetzung braucht es deshalb eine neue Produktentscheidung (PD) und eine ADR, die ADR-003 ergänzt (Abschnitt 8).

Grundlage ist die Entscheidung des Projektinhabers vom 26.11.2026, festgehalten als PD-011 und ADR-037: **Jede Transition hat höchstens eine Aktion** (0 oder 1). Mehrere Aktionen brauchen eine Kette von Zuständen. Dieses Konzept geht von dieser Regel aus.

---

## 1. Ausgangslage und didaktisches Ziel

### 1.1 Was die App heute vermittelt

Panda Garden lehrt **Transduktoren**. Ein Mealy-Automat liest in jedem Schritt eine Sensorbelegung und gibt an der Transition eine Ausgabe aus, nämlich eine Aktion. Er wechselt dabei in einen Folgezustand. Seit der Einzelaktions-Regel gilt genau das Lehrbuchbild: **ein Eingabesymbol, höchstens ein Ausgabesymbol pro Übergang**. Erfolg bedeutet: Der Automat erreicht `STOP`, und die Endwelt erfüllt die Erfolgskriterien.

Ein **Akzeptor** (DEA, deterministischer endlicher Automat) hat dagegen **keine Ausgabe während des Laufs**. Er liest ein Wort vollständig, Zeichen für Zeichen. Danach zählt nur noch, ob er in einem akzeptierenden Zustand steht: **Ja** oder **Nein**.

| | Mealy-Automat (heute) | Akzeptor / DEA (neu) |
|---|---|---|
| Eingabe je Schritt | Belegung der gewählten Sensoren | genau ein Zeichen des Wortes |
| Ausgabe | eine Aktion an der Transition (0 oder 1) | keine; nur das Urteil am Ende |
| Ende | Transition nach `STOP` | Wort zu Ende gelesen |
| Ergebnis | Endwelt, geprüft durch Kriterien | `accept` oder `reject` |
| Endlos möglich? | ja (Schrittlimit nötig) | nein, nach `n` Zeichen ist Schluss |

### 1.2 Was Lernende verstehen sollen

| Begriff | Kindgerechte Fassung (Lexikon-Entwurf) |
|---|---|
| Zeichen, Alphabet | Ein Feld im Beet ist ein Zeichen: Blüte oder leer. Mehr Zeichen gibt es nicht. Das ist das Alphabet. |
| Wort | Eine Reihe von Zeichen, zum Beispiel Blüte, leer, Blüte. |
| Leeres Wort | Ein Beet ohne ein einziges Feld. Auch das ist ein Wort. |
| Wort zu Ende gelesen | Der Panda steht vor dem Felsen. Jetzt entscheidet sein Zustand. |
| Akzeptierender Zustand | Ein Ja-Zustand. Endet das Lesen hier, sagt der Automat Ja. |
| Akzeptieren / Ablehnen | Ja, das Wort gehört dazu. Oder: Nein, es gehört nicht dazu. |
| Sprache | Alle Wörter, zu denen der Automat Ja sagt. Das können unendlich viele sein. |
| Gegenbeispiel | Ein Wort, bei dem dein Automat falsch entscheidet. |
| Fangzustand | Ein Zustand, aus dem man nie wieder herauskommt. |

Fachwörter bleiben und werden erklärt (ADR-035). Die Lesbarkeitsregeln aus ADR-035 gelten auch für diese Texte: höchstens 20 Wörter pro Satz, im Mittel höchstens 12, immer du-Form.

### 1.3 Didaktische Kernaussagen

1. Ein Akzeptor **antwortet erst am Ende**. Ein früher Ja-Zustand nützt nichts, wenn danach noch Zeichen kommen.
2. Ein Zustand **merkt sich eine Eigenschaft des bisher gelesenen Anfangs**, etwa „bisher gerade viele Blüten“. Das Kapitel „Zählen und merken“ bereitet das vor (L25 bis L28).
3. Eine Sprache ist eine **Menge**. Beispielwörter zeigen nur einen Ausschnitt dieser Menge, und ein Gegenbeispiel widerlegt einen Automaten.

---

## 2. Wie ein Wort in der Panda-Welt aussieht

### 2.1 Varianten

| Variante | Idee | Vorteile | Nachteile |
|---|---|---|---|
| **A: Beet mit Felsen am Ende** | Eine Zeile von Feldern, Blüte oder leer. Der Panda liest von links nach rechts und geht nur vorwärts. Hinter dem Wort folgt ein leeres Wortende-Feld, danach ein Felsen. | nutzt nur v1-Objekte und vorhandene Sensoren; der Felsen unterbricht den Torus-Ring; das leere Wort ist darstellbar; das Wortende ist sichtbar | Wortlänge höchstens 18 (Weltbreite ≤ 20, PD-007) |
| B: Felsen direkt nach dem letzten Zeichen | Der Panda steht auf dem letzten Zeichen und sieht den Felsen schon (`rockFront`). | eine Spalte kürzer | Das Lesen des letzten Zeichens und das Wortende fallen in einen Schritt (Vorausschau statt DEA); das leere Wort ist nicht darstellbar |
| C: Wort im Torus-Ring ohne Marke | Das Beet füllt eine ganze Zeile, der Panda läuft im Kreis. | kein zusätzliches Objekt | Das Wortende ist nicht erkennbar; der Lauf endet nie. **Ungeeignet.** |
| D: Schlangenlinie über mehrere Zeilen | längere Wörter | mehr Zeichen | Der Panda müsste sich drehen, das „Nur vorwärts“-Prinzip geht verloren |
| E: drittes Zeichen „Bonsai“ | Alphabet {Blüte, leer, Bonsai} | reichere Sprachen | Ein Bonsai kann nicht unter dem Panda stehen. `move` schiebt ihn weg und verändert damit das Wort. Ein neuer Sensor wäre nötig (ADR-015). |
| F: abstraktes Wort ohne Welt | Textband „B . B“, kein Garten | technisch am einfachsten | verliert die Panda-Metapher und die Anbindung an die bisherigen Kapitel |

### 2.2 Empfehlung: Variante A, Welt aus dem Wort erzeugt

Beispiel: das Wort **Blüte, leer, Blüte** (Kurzschreibweise in dieser Doku: `B.B`).

```
         x=0    x=1    x=2    x=3    x=4
  y=0   ~~~~~  ~~~~~  ~~~~~  ~~~~~  ~~~~~    Hecke (nur Dekoration)
  y=1   [P B]  [   ]  [ B ]  [ E ]  [ # ]    P = Panda, Blick nach Osten
  y=2   ~~~~~  ~~~~~  ~~~~~  ~~~~~  ~~~~~    E = Wortende-Feld, # = Felsen
         \_____ Wort ______/
```

- **Alphabet:** `blossom` (Blüte auf dem Feld) und `empty` (keine Blüte). Gelesen wird mit dem vorhandenen Sensor `onBlossom`.
- **Lesekopf = Panda.** Er startet auf dem ersten Zeichen bei `(0,1)` und blickt nach Osten. Bei jedem Leseschritt führt er genau die Aktion `move` aus.
- **Wortende:** Ein Wort mit `n` Zeichen belegt `x = 0 … n−1`. Das Wortende-Feld ist `x = n`, der Felsen steht bei `x = n+1`. Der Panda ist genau dann am Wortende, wenn `rockFront` gilt. Die Weltbreite ist `max(3, n+2)`, die Höhe 3.
- **Torus:** Der Felsen trennt den Ring auf, der Panda überquert nie einen Rand. Ein Hinweis zum Rand ist für Beete deshalb unnötig.
- **Leeres Wort:** Der Panda steht gleich auf dem Wortende-Feld (`n = 0`, Breite 3) und hat schon zu Ende gelesen.
- **Erzeugte Welt:** Eine reine, deterministische Core-Funktion `wordWorld(word)` baut die Welt. Gespeichert wird **nur das Wort**, nie eine frei gestaltete Welt. Dadurch gibt es keine kaputten Beete und keine Abweichung zwischen Wort und Welt. Ein Welteditor ist für solche Level nicht nötig. Dekorationen wie die Hecke oder eine Wortende-Fahne sind rein visuell.

---

## 3. Wie „Akzeptieren“ ausgedrückt wird

### 3.1 Varianten

**Variante 1: Mealy-Brücke ohne Engine-Änderung.** Der normale Mealy-Automat liest das Beet und gibt das Urteil als Weltzustand aus, zum Beispiel „Ja = am Ende nach Norden blicken“. Das passt zum vorhandenen Kriterium `pandaFacing`. L28 „Gerade oder ungerade?“ arbeitet bereits nach diesem Muster. Die Variante ist sofort als Inhalt machbar. Sie kennt aber keinen akzeptierenden Zustand: Der Automat **berechnet** eine Antwort und gibt sie aus, er **ist** nicht der Akzeptor.

**Variante 2: zwei terminale Zustände `ACCEPT` / `REJECT` („Ja-Stopp“ / „Nein-Stopp“).** Diese Variante liegt nah an der heutigen `STOP`-Semantik. Sie erlaubt aber ein frühes Urteil („erstes Zeichen Blüte, also Ja“), ohne das Wort zu Ende zu lesen. Genau das soll man beim DEA nicht lernen. Verbietet man das mit einer Regel („Übergang nach Ja/Nein nur bei Wortende“), braucht jeder Zustand eine zusätzliche Ende-Regel. Das ergibt mehr Kanten und eine schlechtere Übersicht.

**Variante 3: markierte akzeptierende Zustände (klassischer DEA).** Jeder normale Zustand hat das Merkmal `accepting: true|false`. Der Lauf endet **automatisch**, sobald das Wort zu Ende gelesen ist. Ist der aktuelle Zustand akzeptierend, lautet das Urteil `accept`, sonst `reject`. Das entspricht 1:1 der Definition (Q, Σ, δ, q₀, F).

### 3.2 Empfehlung

**Variante 3 für den neuen Akzeptor-Modus**, und **Variante 1 als einzelnes Brückenlevel** am Anfang des Kapitels. So sehen die Lernenden den Unterschied: Zuerst gibt der Panda die Antwort per Blickrichtung selbst aus, danach entscheidet allein der Zustand.

### 3.3 Laufsemantik im Akzeptor-Modus (Vorschlag, normativ zu übernehmen)

Ein Akzeptor ist ein **eingeschränkter Automat derselben Engine**:

- Jeder normale Zustand hat genau einen gewählten Sensor, `onBlossom`. Die Wahl ist fest und wird in der UI als „Zeichen“ angezeigt. Das ist eine bewusste Ausnahme von „Sensoren pro Zustand wählbar“.
- Jede Transition hat die Bedingung `onBlossom: true | false | any`. In der UI heißt das „Blüte“, „leer“ oder „egal“. Sie hat **genau eine Aktion `move`**, das passt zur Einzelaktions-Regel. Die UI blendet die Aktion aus, weil Lesen immer „ein Feld weiter“ bedeutet.
- `STOP` ist nicht erlaubt. Es gibt keine Ausgabeaktionen (`pickBlossom` usw.), denn Lesen verändert das Wort nicht.

Ablauf eines Laufs:

1. **Vor jedem Schritt** wird geprüft, ob das Wort zu Ende gelesen ist (`rockFront` im aktuellen Snapshot). Wenn ja, endet der Lauf mit `haltedNormally` und dem Grund `endOfWord`. Das Urteil (`verdict`) ist `accept`, wenn der aktuelle Zustand akzeptierend ist, sonst `reject`. Diese Endprüfung ist **kein Schritt**.
2. Andernfalls folgt ein normaler atomarer Schritt nach `game-semantics.md` §6: Sensor lesen, genau eine Transition wählen, `move` ausführen, Folgezustand setzen.
3. Ein Wort der Länge `n` braucht also **genau `n` Schritte**. Jeder Lauf endet sicher. `maxSteps` wird nicht gespeichert, die Engine setzt intern `n` ein.

| Ausgang | Akzeptor-Modus |
|---|---|
| `haltedNormally` + `verdict: accept` / `reject` | regulärer Ausgang, das Wort ist zu Ende gelesen |
| `error` / `NO_MATCHING_TRANSITION` | durch Validierung ausgeschlossen (Vollständigkeit ist Pflicht, siehe 5.2) |
| `error` / `BLOCKED_BY_ROCK` | unmöglich, weil die Endprüfung vor dem Schritt liegt |
| `stepLimitExceeded` | unmöglich |
| `stoppedByUser` | möglich, ergibt **kein Urteil** und nie einen Erfolg |

Eine fehlende Transition behandelt der klassische partielle DEA als stilles „Nein“. Das ist für Kinder schwer zu durchschauen. Empfehlung: **Vollständigkeit wird erzwungen.** Für jeden Zustand müssen beide Zeichen abgedeckt sein. Wer „sonst immer Nein“ will, baut sichtbar einen **Fangzustand**.

---

## 4. Akzeptieren einer Sprache

### 4.1 Level als Sprache, Testwelten als Beispielwörter

Ein Akzeptor-Level beschreibt eine Sprache, zum Beispiel: „Alle Beete, in denen gerade viele Blüten liegen.“ Seine Testfälle sind **Beispielwörter mit erwartetem Urteil**:

```
Sprache: "gerade Anzahl Blüten"         Urteil erwartet   dein Automat
  (leeres Wort)                          Ja                Ja    ok
  B                                      Nein              Nein  ok
  B.B                                    Ja                Nein  FALSCH  <- Gegenbeispiel
  ..                                     Ja                Ja    ok
```

- Die Testfälle heißen in der UI **„Beispielwörter“**. Positive Beispiele gehören zur Sprache, negative nicht. Jedes Level braucht beide Sorten.
- Jedes Wort ist ein eigener Lauf auf eigenem Snapshot, mit demselben Automaten (PD-002). Jedes Wort lässt sich einzeln debuggen.
- Meldung am Ende: „Dieses Wort gehört zur Sprache. Dein Automat sagt: Nein.“ Das Urteil steht immer als Text da, nie nur als Farbe.
- PD-007 erlaubt höchstens 10 Testwelten. Für Sprachen reicht das nicht. Vorschlag für Akzeptor-Level: **bis zu 63 Beispielwörter**. Das sind genau alle Wörter bis Länge 5 (1 + 2 + 4 + 8 + 16 + 32). Die Liste ist kompakt, Tabs wie bei Testwelten passen nicht.

### 4.2 Zusatzwörter bis Länge n

Ein Wunsch ist, alle Wörter bis zu einer Länge `n` automatisch zu erzeugen. Woher käme dann das erwartete Urteil?

- **Aus einer versteckten Referenzlösung?** Nein. Referenzlösungen gehören nicht ins Levelpaket (PD-003), und versteckte Prüfungstests sind ein Nicht-Ziel von v1.
- **Aus einer Sprachbeschreibung, die die Engine auswertet** (Muster, regulärer Ausdruck)? Das wäre eine eigene kleine Sprache mit Parser. Siehe Ausschlüsse in Abschnitt 6.
- **Empfehlung:** Erzeugt wird nur **im Leveleditor**. „Wörter bis Länge n ergänzen“ (n ≤ 5) legt alle fehlenden Wörter an. Ihr Urteil setzt die Autorin von Hand, oder der Editor übernimmt es aus einem eigenen Akzeptor in ihrem Projekt. Gespeichert wird eine **explizite, sichtbare Liste**. Zur Laufzeit wird nichts erzeugt.

### 4.3 Sprache des eigenen Automaten ansehen

Zusätzlich gibt es ein Werkzeug zum Erkunden, **„Was dein Automat sagt“**. Es lässt den Automaten der Lernenden über alle Wörter bis Länge 4 laufen (31 Wörter, höchstens 4 Schritte je Wort, sofort fertig). Das Ergebnis erscheint in zwei Spalten: „sagt Ja“ und „sagt Nein“. Erwartete Urteile braucht das Werkzeug nicht. So wird „Sprache = Menge der akzeptierten Wörter“ sichtbar, und Lernende finden selbst Gegenbeispiele.

### 4.4 Warum endlich viele Wörter die Sprache nicht beweisen

Wie bei PD-003 gilt: **Bestandene Beispielwörter zeigen nur, dass der Automat bei diesen Wörtern richtig entscheidet.** Die Sprache selbst ist meist unendlich. Ein Automat kann alle 63 Wörter bis Länge 5 richtig beurteilen und beim Wort der Länge 6 versagen, zum Beispiel wenn er „höchstens fünf Blüten“ statt „gerade viele Blüten“ prüft. Die UI sagt deshalb nie „Sprache bewiesen“, sondern „Alle Beispielwörter richtig beurteilt“. Ein Lexikon-Tipp lädt ein, ein Gegenbeispiel zu suchen.

*Fachlicher Hinweis für Lehrkräfte und eine mögliche spätere Erweiterung:* Für vollständige DEAs ist Gleichheit entscheidbar. Haben zwei DEAs `r` und `s` Zustände und beurteilen sie alle Wörter bis Länge `r + s − 2` gleich, dann erkennen sie dieselbe Sprache. Mit einer Grenze für die Zahl der Zustände könnte eine Beispielliste also tatsächlich beweisend sein. Das bleibt optional (Abschnitt 6).

### 4.5 Beschreibung der Sprache

- `metadata.description` beschreibt die Sprache in Kindersprache wie bisher. Ortsangaben-Tests (ADR-034) entfallen, dafür prüft ein Test die Beispielwörter (Abschnitt 5.9).
- Optional gibt es `metadata.languageNotation`, einen **reinen Anzeigetext** für ältere Lernende, zum Beispiel `{ w | w beginnt mit B }` oder `B…`. Er wird **nie ausgewertet**.

---

## 5. Notwendige Änderungen je Schicht

### 5.1 Fachmodell und Engine (`core`, `simulation`; Modulgrenzen nach ADR-019 unverändert)

```ts
// src/core/types.ts (Skizze)
export type AutomatonKind = 'mealy' | 'acceptor'
export interface Automaton {
  readonly kind?: AutomatonKind        // fehlt = 'mealy'
  readonly startStateId: string
  readonly states: readonly AutomatonState[]
  readonly transitions: readonly Transition[]
}
export interface AutomatonState {
  readonly id: string
  readonly name: string
  readonly selectedSensors: readonly SensorId[]   // acceptor: genau ['onBlossom']
  readonly accepting?: boolean                    // nur acceptor; fehlt = false
}
export type WordSymbol = 'blossom' | 'empty'
export type Word = readonly WordSymbol[]
export type Verdict = 'accept' | 'reject'
export type LevelMode = 'program' | 'direct' | 'acceptor'
```

- `src/core/word.ts` (neu): `wordWorld(word): World` und `readWord(world): Word | undefined`. Die zweite Funktion dient Anzeige und Tests.
- `src/core/automaton.ts`: validiert je nach `kind` (Abschnitt 5.2). `transitionsOverlap`, `sensorAssignments` und die Erreichbarkeit bleiben unverändert und werden wiederverwendet.
- `src/simulation/run.ts` und `headless.ts`: Endprüfung vor jedem Schritt (3.3). Das Laufergebnis enthält zusätzlich `haltReason: 'stopState' | 'endOfWord'` und `verdict?`.
- `src/simulation/step.ts`: **keine Änderung.** Ein Akzeptor-Schritt ist ein gewöhnlicher Schritt mit einer `move`-Aktion.
- `src/simulation/history.ts`: Snapshots tragen die Leseposition (Index im Wort), damit der Debugger exakt rückwärts gehen kann (ADR-028).
- **Kanonische Form und Hashes (ADR-020):** Standardwerte (`kind: 'mealy'`, `accepting: false`) lässt die kanonische Form weg. Dann bleiben alle vorhandenen Automaten- und Level-Hashes gleich, und vorhandene Testergebnisse bleiben gültig.

### 5.2 Diagnosen (neue Codes, nur ergänzt, nie umbenannt)

| Code | Schwere | Phase / Ort | Bedeutung |
|---|---|---|---|
| `ACCEPTOR_SENSOR_NOT_ALLOWED` | Fehler | Automat, Phase 1 | Ein Zustand wählt andere Sensoren als genau `onBlossom` |
| `ACCEPTOR_ACTION_NOT_ALLOWED` | Fehler | Automat, Phase 1 | Die Aktion einer Transition ist nicht genau `move` |
| `ACCEPTOR_STOP_NOT_ALLOWED` | Fehler | Automat, Phase 1 | Transition nach `STOP` in einem Akzeptor |
| `ACCEPTING_ON_MEALY` | Fehler | Automat, Phase 1 | `accepting` an einem Zustand eines Mealy-Automaten |
| `ACCEPTOR_INCOMPLETE` | Fehler | Automat, Phase 2 | Für ein Zeichen in einem Zustand fehlt die Transition (`stateId`, `symbol`) |
| `NO_ACCEPTING_STATE` | Warnung | Automat, Phase 2 | Kein akzeptierender Zustand ist erreichbar, der Automat sagt immer Nein |
| `AUTOMATON_KIND_MISMATCH` | Fehler | Levelprüfung | Die Art des Automaten passt nicht zum `mode` des Levels |
| `DUPLICATE_WORD` | Fehler | Level | Dasselbe Beispielwort steht zweimal in der Liste |
| `NO_POSITIVE_EXAMPLE` / `NO_NEGATIVE_EXAMPLE` | Warnung | Level | Die Sprache ist nur einseitig belegt |

- Im Akzeptor-Modus entfallen `STOP_UNREACHABLE` und `INCOMPLETE_COVERAGE`. Den zweiten Code ersetzt der Fehler `ACCEPTOR_INCOMPLETE`. Schweregrade bleiben pro Code fest.
- Wortlänge (≤ 18) und Wortanzahl (≤ 63) melden `LIMIT_EXCEEDED` mit `wordLengthMax` bzw. `wordsMax`.
- Jeder neue Code bekommt `diagnostic.<CODE>.title/detail` (vorhandener i18n-Test). Graph und Tabelle zeigen die Diagnosen an denselben Elementen (PD-006).

### 5.3 Level-Schema, Erfolg und Ergebnis

Vorschlag für ein Akzeptor-Level:

```json
{
  "format": "panda-garden-level", "schemaVersion": 2,
  "id": "L35-gerade-bluetenzahl", "revision": 1, "mode": "acceptor",
  "metadata": { "title": "Gerade viele Blüten", "difficulty": 3,
                "description": "Sag Ja, wenn im Beet gerade viele Blüten liegen.",
                "languageNotation": "{ w | Anzahl B in w ist gerade }" },
  "words": [
    { "id": "w0", "word": [], "expected": "accept" },
    { "id": "w1", "word": ["blossom"], "expected": "reject" },
    { "id": "w2", "word": ["blossom", "empty", "blossom"], "expected": "accept" }
  ],
  "hints": ["..."]
}
```

- Bei `mode: "acceptor"` ersetzt `words[]` das Feld `testCases[]`. Das regelt `oneOf` im Schema. Kriterien wie `pandaAt` ergeben für Beete keinen Sinn. Ein eigenes Feld `expected` ist klarer als ein Kriterium `{type: "verdict"}` neben dem dann sinnlosen Pflichtkriterium `haltedNormally`.
- Das erste Wort der Liste ist das **Hauptwort**. Es wird beim Öffnen gezeigt (entspricht `role: main`). Alle Wörter sind Pflicht (`completed` nach PD-004 erst, wenn alle bestanden sind).
- Ergebnis je Wort (Ergänzung zu `diagnostics-and-run-status.md` §8): `pass` bei Urteil = erwartetes Urteil, sonst `fail` mit `verdictMismatch: { expected, actual }`. `cancelled` bleibt wie bisher.
- Das Projekt (`project-v1`) trägt den Automaten mit `kind`. Das Automaten-Schema (`automaton-v1.schema.json`) erhält `kind` und `accepting`.

### 5.4 Schemaversion und Migration (ADR-012, ADR-021)

- ADR-035 hat neue optionale Felder noch in v1 aufgenommen, weil v1 unveröffentlicht war. Inzwischen gibt es den Release-Kandidaten `1.0.0-rc.1`. Ein neuer `mode`-Wert und eine neue Form der Testfälle würden ältere Installationen mit einer unklaren `SCHEMA_VIOLATION` scheitern lassen.
- **Empfehlung:** Level, Automat, Projekt, Paket und Backup bekommen Schemaversion 2. Die Migration `migrate<Format>V1ToV2` ist für alle vorhandenen Daten eine Identität plus neue Versionsnummer, mit Vorher-/Nachher-Fixtures in `fixtures/migrations/`. Ältere App-Versionen lehnen v2 dann klar mit `UNSUPPORTED_SCHEMA_VERSION` ab.
- Fällt die Entscheidung **vor** der finalen 1.0, wäre auch eine v1-Erweiterung möglich (offene Frage F8).

### 5.5 Level-Checker (`src/simulation/level-checker.ts`)

- `checkLevel` verzweigt nach `levelMode`. Neu ist `checkWord(automaton, entry)`: Es erzeugt mit `wordWorld` die Welt, lässt den Automaten laufen und vergleicht das Urteil. Bei falschem Urteil liefert es `fail` mit `verdictMismatch`.
- Vor dem Lauf prüft der Checker die Automatenart (`AUTOMATON_KIND_MISMATCH`).
- Neu ist `languageSample(automaton, maxLength)` für die Ansicht „Was dein Automat sagt“ (4.3), ebenfalls rein und headless.

### 5.6 UI

| Bereich | Änderung |
|---|---|
| **Übergangstabelle** (Haupteditor auf Telefonen, ADR-010) | Klassische DEA-Tabelle: eine Zeile je Zustand, Spalten „Start“, „Ja-Zustand (akzeptierend)“ als Schalter, „bei Blüte →“, „bei leer →“ mit Auswahl des Folgezustands. Kein Sensor-Picker, keine Aktionsspalte. „egal“ erscheint als zusammengefasste Zelle. |
| **Graph** (React Flow, ADR-009) | Akzeptierende Zustände als **Doppelkreis**, Startpfeil wie bisher, kein Stopp-Knoten. Kantenbeschriftung „Blüte“, „leer“ oder „Blüte, leer“, keine Aktion. Tabelle und Graph bearbeiten **ein gemeinsames Modell**. |
| **Debugger** | Wortleiste über der Welt: gelesener Teil abgeblendet, aktuelles Zeichen markiert (Lesekopf), Rest normal. Pfad der Zustände `gerade –B→ ungerade –.→ ungerade`. Am Ende: „Wort zu Ende gelesen. ‚gerade‘ ist ein Ja-Zustand, also: Ja.“ Einzelschritt und Rückwärtsschritt wie bisher. |
| **Lernmodus** | Liste der Beispielwörter statt Testwelt-Reitern, mit erwartetem Urteil, Ergebnis und „Debuggen“. „Alle Wörter testen“ statt „Alle Welten testen“. Werkzeug „Was dein Automat sagt“. |
| **Leveleditor** | **Wort-Editor statt Welteditor:** Knöpfe „Blüte“, „leer“, „Zeichen löschen“, Schalter für Ja/Nein, „Wörter bis Länge n ergänzen“. Die Vorschau zeigt die erzeugte Welt. Moduswahl erweitert um „Sprache erkennen (Akzeptor)“. Ein Moduswechsel nach begonnener Arbeit erzeugt eine neue Revision. |
| **Sandbox** | Optional in Ausbaustufe 2: Auswahl der Automatenart. Im Akzeptor-Modus ersetzt eine Worteingabe den Welteditor. |
| **Rückmeldungen** (ADR-035) | „Fast!“ mit dem Gegenbeispiel. Bei vollständigem Erfolg der übliche Abschluss mit Konfetti. Keine Punkte oder Sterne (PD-009). |

Der Wechsel zwischen Mealy und Akzeptor in einem bestehenden Projekt ist **nicht** vorgesehen. Die Art wird beim Anlegen festgelegt, Konvertierung wäre unnötige Komplexität.

### 5.7 Lernpfad: neues Kapitel 8 „Wörter und Sprachen“

Das Kapitel folgt nach „Zählen und merken“, weil Zählen mit Zuständen die Vorarbeit ist. Es kann vor oder nach „Labyrinthe“ stehen (offene Frage F1). Kapitel-Intro: „Der Panda liest ein Beet und sagt am Ende Ja oder Nein.“

| Nr. | Level-ID (Vorschlag) | Sprache | Modus | Referenz-DEA | Neue Begriffe |
|---|---|---|---|---|---|
| 1 | `L33-ja-oder-nein` | enthält eine Blüte (Urteil per Blickrichtung) | Mealy (Brücke) | 2 Zustände + `STOP` | Wort, Zeichen |
| 2 | `L34-das-erste-zeichen` | beginnt mit Blüte | Akzeptor | 3 (Start, Ja-Falle, Nein-Falle) | Akzeptor, akzeptierender Zustand, Wortende |
| 3 | `L35-irgendwo-eine-bluete` | enthält mindestens eine Blüte | Akzeptor | 2 | Sprache |
| 4 | `L36-das-letzte-zeichen` | endet auf Blüte | Akzeptor | 2 | (Antwort erst am Ende) |
| 5 | `L37-gerade-bluetenzahl` | gerade Anzahl Blüten (leeres Wort: Ja) | Akzeptor | 2 | leeres Wort |
| 6 | `L38-keine-zwei-luecken` | keine zwei leeren Felder nebeneinander | Akzeptor | 3 (davon ein Fangzustand) | Fangzustand |
| 7 (Knobel) | `L39-genau-zwei-blueten` | genau zwei Blüten | Akzeptor | 4 | Gegenbeispiel |
| 8 (Knobel) | `L40-abwechselnd` | Blüte und leer wechseln sich immer ab | Akzeptor | 4 | – |

Beispiel L37, Graph und Tabelle:

```
          leer                    leer
         +----+                  +----+
         v    |      Blüte       v    |
  --> (( gerade )) ----------> ( ungerade )
                  <----------
                     Blüte
```

| Zustand | Start | Ja-Zustand | bei Blüte | bei leer |
|---|---|---|---|---|
| gerade | ja | ja | ungerade | gerade |
| ungerade | | nein | gerade | ungerade |

- Jedes Level erhält einen Referenzautomaten (PD-003), eine Panda-Zeile und mindestens zwei gestufte Tipps (ADR-035).
- Die Abdeckungsregeln aus PD-008 (alle Aktionen und Sensoren, Torus-Randübertritt) gelten weiter **nur für Mealy-Level**. Akzeptor-Referenzen zählen dafür nicht.
- Für das neue Kapitel ändert sich nur `learn-path.json`; die Lernpfad-Karte wird berechnet (ADR-035).

### 5.8 Lexikon und Glossar

- `src/content/glossary.json` (Lexikon): neue Einträge `wort`, `zeichen`, `alphabet`, `sprache`, `akzeptor`, `akzeptierender-zustand`, `wortende`, `leeres-wort`, `fangzustand`, `gegenbeispiel`.
- `docs/development/glossary.md` (Entwickler-Glossar): Wort `word`, Zeichen `symbol` (`blossom`/`empty`), Alphabet `alphabet`, Sprache `language`, Akzeptor `acceptor` (`kind: 'acceptor'`), akzeptierender Zustand / Ja-Zustand `accepting`, Urteil `verdict` (`accept`/`reject`), Beispielwort `words[]`, Hauptwort, Wortende `endOfWord`, Fangzustand `trapState` (nur Doku, kein Feld).
- **Begriffsabgrenzung:** „Stopp“ bleibt ausschließlich der Mealy-Stop-Zustand. Im Akzeptor-Modus heißt es „Wort zu Ende gelesen“, nicht „Stopp“.

### 5.9 Tests

- **Golden:** neu `fixtures/golden/acceptor-cases.json`. Es enthält `wordWorld` für das leere Wort, Länge 1 und Länge 18, Läufe mit Urteil, die Grenze „Endprüfung kein Schritt“, Rückwärtsschritt über das Wortende und alle neuen Diagnosecodes. Fehlercodes werden als sortierte Menge verglichen.
- **Referenzlevel:** `tests/golden/reference-levels.test.ts` lässt jeden Akzeptor-Referenzautomaten gegen alle Beispielwörter laufen.
- **Qualitätstest gegen Schein-Level:** Die trivialen Automaten „immer Ja“ und „immer Nein“ müssen jedes eingebaute Akzeptor-Level **nicht bestehen**. Dazu kommt ein Test, dass jedes Level die Sprache seiner Beschreibung wirklich trennt. Er vergleicht die Referenz mit einem handgeschriebenen Prädikat im Test über alle Wörter bis Länge 6.
- **Unit:** Validierung je `kind`, Hash-Stabilität für vorhandene Mealy-Automaten (5.1), Migrationen v1→v2 mit Fixtures.
- **E2E:** ein Akzeptor-Level vollständig in Tabelle und Graph lösen; Gegenbeispiel debuggen; Telefon-Viewport 360 × 800; axe für alle neuen Ansichten.
- **Lern-Inhalte:** Lesbarkeit, Begriffe, Tipps wie in `tests/golden/learn-path.test.ts`.

### 5.10 Barrierefreiheit (PD-010) und i18n (ADR-023)

- Die Wortleiste hat eine Textalternative: „Wort: Blüte, leer, Blüte. Gelesen: 2 von 3 Zeichen. Zustand: ungerade.“ Änderungen im Einzelschritt meldet eine `aria-live`-Region.
- Ein Ja-Zustand ist **nicht nur** am Doppelkreis erkennbar. Er hat einen Text im zugänglichen Namen („gerade, Ja-Zustand“) und ein Symbol mit ausreichendem Kontrast.
- Urteil und Ergebnis stehen immer als Text da, Farbe kommt nur zusätzlich. Wort-Editor und Ja-Schalter sind vollständig per Tastatur bedienbar, Touch-Ziele mindestens 44 × 44 px.
- Alle Texte laufen über i18n-Keys, zum Beispiel `symbol.blossom`, `symbol.empty`, `verdict.accept`, `verdict.reject`, `automaton.kind.acceptor`, `word.empty` („leeres Wort“). Codekennungen bleiben englisch. Die Kurzschreibweise `B.B` gibt es nur in der Doku. Die UI zeigt Symbole und Wörter.

---

## 6. Optionale Erweiterungen und bewusste Ausschlüsse

**Optional, später, jeweils eigene Entscheidung:**

| Erweiterung | Nutzen | Hinweis |
|---|---|---|
| Level-Typ „Gegenbeispiel finden“ | Lernende bekommen einen fehlerhaften Automaten und legen ein Wort, bei dem er falsch entscheidet. | braucht ein Urteil ohne Referenz, z. B. per expliziter Liste |
| Beweisende Prüfung mit Zustandsgrenze (4.4) | „Sprache wirklich erkannt“ statt „Beispiele richtig“ | nur mit Zustandsgrenze im Level; Gefahr einer versteckten Prüfung |
| Äquivalenzprüfung gegen die Referenz, nur in der CI | prüft, ob die Beispielliste die Sprache ausreichend trennt | betrifft nur die Qualität der Inhalte, nicht die Lernenden |
| Drittes Zeichen (Variante E) | reichere Sprachen | neuer Sensor nach ADR-015 |
| Akzeptor-Modus in der Sandbox | freies Experimentieren | Ausbaustufe 2 |

**Ausgeschlossen, mit Begründung:**

- **NEA:** Nichtdeterminismus widerspricht dem deterministischen, atomaren Schritt (ADR-003, ADR-007). Ein Debugger mit nur einem Pfad und eindeutigen Snapshots wäre nicht mehr möglich. Eine Darstellung als „mehrere Pandas zugleich“ wäre ein eigenes Projekt.
- **Reguläre Ausdrücke:** Sie bräuchten einen Parser und eine Auswertung, also eine eigene kleine Sprache. Sie haben keine Entsprechung in der Gartenwelt. `languageNotation` bleibt reiner Anzeigetext.
- **Minimierung, Produktautomat, Komplement als Algorithmen:** Inhalte der Oberstufe und Hochschule. Für die Zielgruppe ab 10 Jahren ist das zu viel. Höchstens als Tipp „Kannst du zwei Zustände zusammenlegen?“.
- **Kellerautomaten, Turingmaschinen:** Sie brauchen Speicher oder Schreiben und Lesen in beide Richtungen. Der Mealy-Modus mit `pickBlossom`/`placeBlossom` könnte auf dem endlichen Torus zwar ein Band nachbilden. Das wäre aber ein anderes Lernziel und bleibt bewusst draußen.
- **Moore-Automaten, ε-Übergänge, partielle DEAs:** Sie bringen hier keinen Lerngewinn. Zur Vollständigkeit siehe 3.3.

---

## 7. Aufwand, Risiken und offene Fragen

### 7.1 Grobe Aufwandsschätzung (Arbeitstage eines Coding-Agenten mit Prüfung)

| Paket | Inhalt | Aufwand |
|---|---|---|
| P0 Entscheidung | PD und ADR schreiben; `game-semantics.md`, `diagnostics-and-run-status.md`, `level-and-project-model.md`, PD-003/005/006/007 ergänzen | 0,5–1 |
| P1 Core und Simulation | Typen, `wordWorld`, Validierung je Art, Endprüfung, Urteil, Historie, Checker, Golden-Fixtures | 3–4 |
| P2 Formate | Schemas v2, Migrationen und Fixtures, Hash-Stabilität, Import/Export, Backup | 2 |
| P3 Programm-UI | DEA-Tabelle, Doppelkreis im Graphen, Wortleiste im Debugger, Wortliste und „Was dein Automat sagt“ | 4–6 |
| P4 Leveleditor | Wort-Editor, Ergänzen bis Länge n, Moduswahl, Validierung | 2–3 |
| P5 Inhalte | Kapitel 8 mit 8 Leveln, Referenzen, Tipps, Lexikon, Lesbarkeit | 2–3 |
| P6 QA und Doku | E2E, axe, manuelle Tastaturprüfung, Benutzerhandbuch, `progress.md` | 2 |
| **Summe** | | **ca. 16–21** |

Vorschlag zur Einordnung: ein eigener Meilenstein **M9 „Akzeptoren und Sprachen“** nach der Web-Version 1.0, unabhängig von M8 (Android). Vertikal geschnitten: Erst P1 mit P2 und ein Level headless, dann P3 mit zwei Leveln spielbar, dann der Rest.

### 7.2 Risiken

- **Überforderung:** Abstrakte Mengenbegriffe für Kinder ab 10. Gegenmittel: Brückenlevel, viele kleine Beispiele, „Was dein Automat sagt“, Kapitel optional platzierbar (F1).
- **Verwechslung der Modi:** „Stopp“ und „Ja-Zustand“, Aktionen und Zeichen. Gegenmittel: getrennte Begriffe (5.8), klar anders aussehende Tabelle, kein Wechsel innerhalb eines Projekts.
- **Scope Creep** zu NEA, regulären Ausdrücken und Minimierung. Gegenmittel: Ausschlüsse ausdrücklich in PD/ADR festhalten.
- **Formatbruch nach 1.0:** Schema v2 und Migrationen kosten auch die Mealy-Daten Testaufwand. Gegenmittel: Identitätsmigration, kanonische Standardwerte, Hash-Stabilitätstest.
- **Falsches Erfolgsgefühl:** „Alle Beispielwörter richtig“ wird als „Sprache erkannt“ gelesen. Gegenmittel: Formulierung nach 4.4, Qualitätstest gegen Schein-Level.
- **Spezifikationsdrift:** PD-003, PD-005 und PD-006 sprechen heute nur von `STOP`. Ohne Anpassung widersprechen sich die normativen Texte.

### 7.3 Offene Fragen an den Projektinhaber

| Nr. | Frage | Empfehlung |
|---|---|---|
| F1 | Gehört Kapitel 8 in den Hauptweg, oder wird es ein optionaler Zweig „für Fortgeschrittene“? Steht es vor oder nach „Labyrinthe“? | Hauptweg nach „Labyrinthe“, mit zwei Knobel-Leveln |
| F2 | Variante 3 (akzeptierende Zustände) statt Ja-/Nein-Stopp? | ja |
| F3 | Vollständigkeit erzwingen, mit sichtbarem Fangzustand statt stillem Nein? | ja |
| F4 | Das leere Wort zulassen? Anzeige „leeres Beet“ oder „leeres Wort“? | zulassen, „leeres Wort“ (Fachwort) |
| F5 | Genügt das Alphabet {Blüte, leer}? | ja, für alle geplanten Level |
| F6 | UI-Begriff: „akzeptierender Zustand“ mit Kurzform „Ja-Zustand“? | ja, beide Begriffe im Lexikon |
| F7 | Akzeptor-Modus auch in der Sandbox, schon in der ersten Stufe? | erst in Stufe 2 |
| F8 | Zeitpunkt: vor der finalen 1.0 (v1-Erweiterung möglich) oder danach (Schema v2)? | danach, als M9 |
| F9 | Bis zu 63 Beispielwörter je Level statt höchstens 10 Testwelten? | ja, nur für Akzeptor-Level |

---

## 8. Nötige Entscheidungen vor der Umsetzung

1. **Neue PD** (nächste freie Nummer) „Akzeptoren und Sprachen“: Scope, Weltdarstellung (2.2), Urteil (3.3), Beispielwörter und Grenzen (4.1), Ausschlüsse (6). Ergänzt PD-003 (Erfolg = richtiges Urteil nach vollständig gelesenem Wort), PD-005 (Endprüfung ist kein Schritt, `maxSteps` abgeleitet), PD-006 (kein `STOP` im Akzeptor) und PD-007 (Wortlänge, Wortanzahl).
2. **Neue ADR** „Akzeptor als eingeschränkter Automat derselben Engine“. Sie ergänzt ADR-003 und konkretisiert den Erweiterungspunkt aus ADR-015 und `docs/extension-points.md`. Sie beschreibt die Formatversion 2 nach ADR-012 und ADR-021.
3. Erst danach Code, in vertikalen Schritten mit Tests, Conventional Commits und Aktualisierung von `docs/development/progress.md` (AGENTS.md).
