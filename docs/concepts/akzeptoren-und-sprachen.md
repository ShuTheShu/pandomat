# Konzept: Akzeptoren, Wörter und Sprachen in Panda Garden

**Status:** Angenommen und umgesetzt am 26.11.2026 (PD-012, ADR-040). Abweichung bei der Umsetzung: Die neuen Felder sind optional in Schemaversion 1 statt Schemaversion 2 (Begründung in ADR-040).
**Zielgruppe:** Projektinhaber (Entscheidung), künftige Entwickler und Coding-Agenten (Umsetzung).
**Scope:** Erweiterung **über den v1-Scope hinaus**. ADR-003 lässt in v1 nur deterministische Mealy-Automaten zu. `docs/extension-points.md` verlangt für DEA-Ansichten einen eigenen Adapter. Vor jeder Umsetzung braucht es deshalb eine neue Produktentscheidung (PD) und eine ADR, die ADR-003 ergänzt (Abschnitt 8).

Grundlage ist die Entscheidung des Projektinhabers vom 26.11.2026, festgehalten als PD-011 und ADR-037: **Jede Transition hat höchstens eine Aktion** (0 oder 1). Mehrere Aktionen brauchen eine Kette von Zuständen. Dieses Konzept geht von dieser Regel aus.

---

## 0. Rückmeldung des Projektinhabers vom 26.11.2026

Angenommen: das Konzept und die Empfehlungen zu F1 bis F9 (Abschnitt 7.3). Ergänzt hat der Projektinhaber:

1. **Längere Wörter:** Die Grenze von 18 Zeichen soll im Akzeptor-Modus fallen oder deutlich steigen. Umsetzung: Abschnitt 2.3.
2. **Mehr Zeichen:** Später kann ein neuer Sensor „Blüte?“ mit mehr als zwei Antworten kommen, etwa „keine“, „rot“, „weiß“. Damit wächst das Alphabet ohne neues Weltobjekt. Umsetzung: Abschnitt 2.4.
3. **Wortende ausdrücklich, später implizit:** Am Anfang soll man sich in jedem Zustand überlegen, was passiert, wenn das Wort jetzt endet. Später darf das implizit geschehen.
4. **Stilles Nein später erlaubt:** Fehlt eine Regel, heißt das später „Nein“. Damit ist man sehr nah am klassischen DEA.
5. **Implizite Aktion erst sichtbar:** Am Anfang zeigt die Oberfläche die Aktion „vorwärts“ an jeder Kante an. Später braucht man sie nicht mehr.
6. Gesucht ist ein Konzept, **wie das eingeführt wird und wie man es einfach umstellt.** Umsetzung der Punkte 3 bis 6: Abschnitt 3.4 (Hilfestufen) und 3.5 (Umstellen).

Damit ändern sich gegenüber der ersten Fassung: die Wortlänge (18 → 40), das Alphabet (Blütensorten), die Vollständigkeitsregel (nur in den Hilfestufen 1 bis 3 Pflicht) und der Lernpfad (Hilfestufen in Kapitel 8, neues Kapitel 9 „Bunte Beete“).

---

## 1. Ausgangslage und didaktisches Ziel

### 1.1 Was die App heute vermittelt

Panda Garden lehrt **Transduktoren**. Ein Mealy-Automat liest in jedem Schritt eine Sensorbelegung und gibt an der Transition eine Ausgabe aus, nämlich eine Aktion. Er wechselt dabei in einen Folgezustand. Seit der Einzelaktions-Regel gilt genau das Lehrbuchbild: **ein Eingabesymbol, höchstens ein Ausgabesymbol pro Übergang**. Erfolg bedeutet: Der Automat erreicht `STOP`, und die Endwelt erfüllt die Erfolgskriterien.

Ein **Akzeptor** (DEA, deterministischer endlicher Automat) hat dagegen **keine Ausgabe während des Laufs**. Er liest ein Wort vollständig, Zeichen für Zeichen. Danach zählt nur noch, ob er in einem akzeptierenden Zustand steht: **Ja** oder **Nein**.

| | Mealy-Automat (heute) | Akzeptor / DEA (neu) |
|---|---|---|
| Eingabe je Schritt | Belegung der gewählten Sensoren | genau ein Zeichen des Wortes |
| Ausgabe | eine Aktion an der Transition (0 oder 1) | keine; nur das Urteil am Ende |
| Ende | Transition nach `STOP` | Wort zu Ende gelesen (oder, ab Hilfestufe 4, keine passende Regel) |
| Ergebnis | Endwelt, geprüft durch Kriterien | `accept` oder `reject` |
| Endlos möglich? | ja (Schrittlimit nötig) | nein, nach höchstens `n` Zeichen ist Schluss |

### 1.2 Was Lernende verstehen sollen

| Begriff | Kindgerechte Fassung (Lexikon-Entwurf) |
|---|---|
| Zeichen, Alphabet | Ein Feld im Beet ist ein Zeichen: Blüte oder leer. Später gibt es auch rosa und weiße Blüten. Alle Zeichen zusammen sind das Alphabet. |
| Wort | Eine Reihe von Zeichen, zum Beispiel Blüte, leer, Blüte. |
| Leeres Wort | Ein Beet ohne ein einziges Feld. Auch das ist ein Wort. |
| Wort zu Ende gelesen | Der Panda steht vor dem Felsen. Jetzt entscheidet sein Zustand. |
| Wortende-Regel | Sie sagt, was gilt, wenn das Wort in diesem Zustand endet: Ja oder Nein. |
| Akzeptierender Zustand | Ein Ja-Zustand. Endet das Lesen hier, sagt der Automat Ja. |
| Akzeptieren / Ablehnen | Ja, das Wort gehört dazu. Oder: Nein, es gehört nicht dazu. |
| Sprache | Alle Wörter, zu denen der Automat Ja sagt. Das können unendlich viele sein. |
| Gegenbeispiel | Ein Wort, bei dem dein Automat falsch entscheidet. |
| Fangzustand | Ein Zustand, aus dem man nie wieder herauskommt. |
| Stilles Nein | Fehlt eine Regel, steht die Antwort fest: Nein. |

Fachwörter bleiben und werden erklärt (ADR-035). Die Lesbarkeitsregeln aus ADR-035 gelten auch für diese Texte: höchstens 20 Wörter pro Satz, im Mittel höchstens 12, immer du-Form.

### 1.3 Didaktische Kernaussagen

1. Ein Akzeptor **antwortet erst am Ende**. Ein früher Ja-Zustand nützt nichts, wenn danach noch Zeichen kommen.
2. Ein Zustand **merkt sich eine Eigenschaft des bisher gelesenen Anfangs**, etwa „bisher gerade viele Blüten“. Das Kapitel „Zählen und merken“ bereitet das vor (L25 bis L28).
3. Eine Sprache ist eine **Menge**. Beispielwörter zeigen nur einen Ausschnitt dieser Menge, und ein Gegenbeispiel widerlegt einen Automaten.
4. **Erst ausführlich, dann knapp.** Zuerst schreibt man alles hin: den Schritt nach vorn, jede Wortende-Regel, jeden Fall. Danach lässt man weg, was immer gleich ist. Am Ende steht der klassische DEA (Abschnitt 3.4).

---

## 2. Wie ein Wort in der Panda-Welt aussieht

### 2.1 Varianten

| Variante | Idee | Vorteile | Nachteile |
|---|---|---|---|
| **A: Beet mit Felsen am Ende** | Eine Zeile von Feldern, jedes ist ein Zeichen. Der Panda liest von links nach rechts und geht nur vorwärts. Hinter dem Wort folgt ein leeres Wortende-Feld, danach ein Felsen. | nutzt nur v1-Objekte; der Felsen unterbricht den Torus-Ring; das leere Wort ist darstellbar; das Wortende ist sichtbar | Die Welt wird breiter als die 20 Felder aus PD-007; das löst Abschnitt 2.3 |
| B: Felsen direkt nach dem letzten Zeichen | Der Panda steht auf dem letzten Zeichen und sieht den Felsen schon (`rockFront`). | eine Spalte kürzer | Das Lesen des letzten Zeichens und das Wortende fallen in einen Schritt (Vorausschau statt DEA); das leere Wort ist nicht darstellbar |
| C: Wort im Torus-Ring ohne Marke | Das Beet füllt eine ganze Zeile, der Panda läuft im Kreis. | kein zusätzliches Objekt | Das Wortende ist nicht erkennbar; der Lauf endet nie. **Ungeeignet.** |
| D: Schlangenlinie über mehrere Zeilen | längere Wörter | mehr Zeichen | Der Panda müsste sich drehen, das „Nur vorwärts“-Prinzip geht verloren |
| E: drittes Zeichen „Bonsai“ | Alphabet {Blüte, leer, Bonsai} | reichere Sprachen | Ein Bonsai kann nicht unter dem Panda stehen. `move` schiebt ihn weg und verändert damit das Wort. **Verworfen**, stattdessen Variante G. |
| F: abstraktes Wort ohne Welt | Textband „B . B“, kein Garten | technisch am einfachsten | verliert die Panda-Metapher und die Anbindung an die bisherigen Kapitel |
| **G: Blütensorten** (Vorschlag des Projektinhabers) | Blüten haben eine Sorte, der Sensor „Blüte?“ antwortet „keine“, „rosa“ oder „weiß“ | mehr Zeichen ohne neues Weltobjekt; der Panda liest weiter nur das eigene Feld; auch in Mealy-Leveln nutzbar | neuer Sensor mit drei Werten (ADR-015), zweite Blütengrafik |

### 2.2 Empfehlung: Variante A, Welt aus dem Wort erzeugt

Beispiel: das Wort **Blüte, leer, Blüte** (Kurzschreibweise in dieser Doku: `B.B`).

```
         x=0    x=1    x=2    x=3    x=4
  y=0   ~~~~~  ~~~~~  ~~~~~  ~~~~~  ~~~~~    Hecke (nur Dekoration)
  y=1   [P B]  [   ]  [ B ]  [ E ]  [ # ]    P = Panda, Blick nach Osten
  y=2   ~~~~~  ~~~~~  ~~~~~  ~~~~~  ~~~~~    E = Wortende-Feld, # = Felsen
         \_____ Wort ______/
```

- **Alphabet:** Jedes Level legt sein Alphabet fest. In Kapitel 8 ist es {leer, Blüte}, ab Kapitel 9 {leer, rosa, weiß} (Abschnitt 2.4). Gelesen wird in allen Fällen mit dem neuen Sensor `blossomKind`. Die Oberfläche nennt ihn im Akzeptor nur „Zeichen“.
- **Lesekopf = Panda.** Er startet auf dem ersten Zeichen bei `(0,1)` und blickt nach Osten. Bei jedem Leseschritt führt er genau die Aktion `move` aus.
- **Wortende:** Ein Wort mit `n` Zeichen belegt `x = 0 … n−1`. Das Wortende-Feld ist `x = n`, der Felsen steht bei `x = n+1`. Der Panda ist genau dann am Wortende, wenn `rockFront` gilt. Die Weltbreite ist `max(3, n+2)`, die Höhe 3.
- **Torus:** Der Felsen trennt den Ring auf, der Panda überquert nie einen Rand. Ein Hinweis zum Rand ist für Beete deshalb unnötig.
- **Leeres Wort:** Der Panda steht gleich auf dem Wortende-Feld (`n = 0`, Breite 3) und hat schon zu Ende gelesen.
- **Erzeugte Welt:** Eine reine, deterministische Core-Funktion `wordWorld(word)` baut die Welt. Gespeichert wird **nur das Wort**, nie eine frei gestaltete Welt. Dadurch gibt es keine kaputten Beete und keine Abweichung zwischen Wort und Welt. Ein Welteditor ist für solche Level nicht nötig. Dekorationen wie die Hecke oder eine Wortende-Fahne sind rein visuell.

### 2.3 Längere Wörter (bis 40 Zeichen)

Die erste Fassung band die Wortlänge an die Weltgröße aus PD-007 (höchstens 20 Felder, also 18 Zeichen). Für Beete ist diese Bindung unnötig:

- **Warum die Weltgrenze hier nicht gilt:** PD-007 schützt frei gestaltete Welten. Sie sollen im Welteditor, auf Telefonen und in Dateien handlich bleiben. Ein Beet wird aber nie bearbeitet und nie als Welt gespeichert. Es entsteht immer neu aus dem Wort.
- **Neue Grenze:** `wordLengthMax` = **40** Zeichen, die Welt ist dann bis zu 42 Felder breit. Für die Engine ist das trivial: höchstens 40 Schritte je Wort, auch bei 63 Beispielwörtern sofort fertig.
- **Warum überhaupt eine Grenze:** Die Wortleiste muss lesbar bleiben (auf Telefonen in höchstens vier Zeilen), und Import-Dateien brauchen eine feste Obergrenze. 40 Zeichen reichen für Gegenbeispiele wie „Dein Automat zählt nur bis fünf“.
- **Technik:** `wordWorld` ist der einzige Erzeuger solcher Welten. Die Prüfung der Weltgröße nach PD-007 gilt für gespeicherte Welten, nicht für erzeugte Beete. Ein Test sichert, dass jede erzeugte Welt höchstens `wordLengthMax + 2` breit ist.
- **Darstellung:** Ab etwa 12 Zeichen passt das Beet auf Telefonen nicht mehr ganz in die Welt-Ansicht. Die Ansicht folgt dann dem Panda (Kamera nach rechts), die Zoom-Steuerung bleibt. Die **Wortleiste** über der Welt zeigt immer das ganze Wort, bei Bedarf umgebrochen, mit markiertem Lesekopf.
- **Eigenes Wort testen:** Im Lernmodus kann man ein eigenes Wort bis 40 Zeichen eingeben und den Automaten darauf laufen lassen. Das zählt nicht für den Abschluss. So sucht man selbst nach Gegenbeispielen, auch nach langen.

### 2.4 Mehr Zeichen: der Sensor „Blüte?“

Vorschlag des Projektinhabers: ein Sensor mit mehr als zwei Antworten. Damit wächst das Alphabet, ohne dass ein neues Weltobjekt nötig ist.

- **Blütensorten:** Eine Blüte hat eine Sorte. Die vorhandene Kirschblüte (`blossom.svg`, rosa) bleibt die **Standardsorte „rosa“**. Neu ist die **„weiße“ Blüte**, eine Margerite mit vielen schmalen Blättern. Beide Sorten sind gleich groß (AGENTS.md: gleiche logische und gezeichnete Größe). Sie unterscheiden sich durch Farbe **und** Form, damit man sie auch ohne Farbsehen auseinanderhält (PD-010).
- **Warum rosa statt rot:** Bleibt die Kirschblüte, wie sie ist, ändern sich keine vorhandenen Welten, Grafiken und visuellen Baselines. Eine dritte Sorte (etwa „rot“, ein Mohn) ist später ohne Formatänderung möglich, weil der Sensor eine Aufzählung ist (offene Frage F10).
- **Sensor:** neue Sensor-ID `blossomKind`, in der Oberfläche **„Blüte?“**. Er liest wie `onBlossom` das eigene Feld und antwortet „keine“ (`none`), „rosa“ (`pink`) oder „weiß“ (`white`). `onBlossom` bleibt und bedeutet „irgendeine Blüte“.
- **Bedingungen:** In einer Regel steht für „Blüte?“ ein Wert oder „egal“. Die Abdeckung eines Zustands rechnet mit 3 statt 2 Möglichkeiten für diesen Sensor. Die Grenze von 32 Regeln pro Zustand reicht, weil „egal“ viele Fälle zusammenfasst.
- **Aktionen ohne Inventar:** `pickBlossom` pflückt jede Sorte. `placeBlossom` pflanzt immer die Standardsorte „rosa“. Es gibt kein Inventar, der Panda „merkt“ sich keine gepflückte Sorte.
- **Kriterium:** `blossomAt` bekommt ein optionales Feld `kind`. Fehlt es, zählt jede Sorte. `noBlossomsRemaining` zählt alle Sorten.
- **Wann der Sensor erscheint:** In der Sensorauswahl steht „Blüte?“ nur, wenn weiße Blüten im Spiel sind: in einer Testwelt des Levels, im Alphabet eines Akzeptor-Levels oder in der Sandbox-Welt. Ein Zustand, der den Sensor schon nutzt, zeigt ihn immer. So bleiben frühe Level so schlank wie heute.
- **Weltformat:** `blossoms: [{ "x": 3, "y": 1, "kind": "white" }]`. Fehlt `kind`, ist es die Standardsorte. Die kanonische Form lässt den Standard weg, deshalb bleiben alle vorhandenen Welt- und Level-Hashes gleich (ADR-020).
- **Einführung im Lernpfad:** Der Sensor kommt zuerst in einem Mealy-Level („Pflücke nur die weißen Blüten“). So lernt man ihn in vertrauter Umgebung kennen, bevor er im Akzeptor zum dritten Zeichen wird (Abschnitt 5.7).

---

## 3. Wie „Akzeptieren“ ausgedrückt wird

### 3.1 Varianten

**Variante 1: Mealy-Brücke ohne Engine-Änderung.** Der normale Mealy-Automat liest das Beet und gibt das Urteil als Weltzustand aus, zum Beispiel „Ja = am Ende nach Norden blicken“. Das passt zum vorhandenen Kriterium `pandaFacing`. L28 „Gerade oder ungerade?“ arbeitet bereits nach diesem Muster. Die Variante ist sofort als Inhalt machbar. Sie kennt aber keinen akzeptierenden Zustand: Der Automat **berechnet** eine Antwort und gibt sie aus, er **ist** nicht der Akzeptor.

**Variante 2: zwei terminale Zustände `ACCEPT` / `REJECT` („Ja-Stopp“ / „Nein-Stopp“).** Diese Variante liegt nah an der heutigen `STOP`-Semantik. Sie erlaubt aber ein frühes Urteil („erstes Zeichen Blüte, also Ja“), ohne das Wort zu Ende zu lesen. Genau das soll man beim DEA nicht lernen. Verbietet man das mit einer Regel („Übergang nach Ja/Nein nur bei Wortende“), braucht jeder Zustand eine zusätzliche Ende-Regel. Das ergibt mehr Kanten und eine schlechtere Übersicht.

**Variante 3: markierte akzeptierende Zustände (klassischer DEA).** Jeder normale Zustand hat das Merkmal `accepting: true|false`. Der Lauf endet **automatisch**, sobald das Wort zu Ende gelesen ist. Ist der aktuelle Zustand akzeptierend, lautet das Urteil `accept`, sonst `reject`. Das entspricht 1:1 der Definition (Q, Σ, δ, q₀, F).

### 3.2 Empfehlung

**Variante 3 für den Akzeptor-Modus**, und **Variante 1 als einzelnes Brückenlevel** am Anfang des Kapitels.

Der Wunsch des Projektinhabers nach einer ausdrücklichen Wortende-Regel nimmt den guten Teil von Variante 2 auf, ohne ihren Nachteil: In den Hilfestufen 1 und 2 (Abschnitt 3.4) hat jeder Zustand eine **Wortende-Regel** „Wenn das Wort jetzt endet: Ja / Nein“. Sie ist nur eine andere Darstellung desselben Merkmals `accepting`. Sie greift nur am Wortende, ein frühes Urteil ist also unmöglich. Später wird dieselbe Angabe zum Doppelkreis.

So sehen die Lernenden drei Schritte: Zuerst gibt der Panda die Antwort per Blickrichtung selbst aus (Brücke). Dann sagt jeder Zustand ausdrücklich, was am Wortende gilt. Zuletzt entscheidet allein die Markierung des Zustands.

### 3.3 Laufsemantik im Akzeptor-Modus (Vorschlag, normativ zu übernehmen)

Ein Akzeptor ist ein **eingeschränkter Automat derselben Engine**:

- Jeder normale Zustand hat genau einen gewählten Sensor, `blossomKind`. Die Wahl ist fest und wird in der UI als „Zeichen“ angezeigt. Das ist eine bewusste Ausnahme von „Sensoren pro Zustand wählbar“.
- Jede Transition hat als Bedingung ein Zeichen des Level-Alphabets oder „egal“. Sie hat **genau eine Aktion `move`**, das passt zur Einzelaktions-Regel. Der Editor setzt sie selbst, man kann sie nicht ändern. Ob die Oberfläche sie zeigt, regelt die Hilfestufe.
- `STOP` ist nicht erlaubt. Es gibt keine Ausgabeaktionen (`pickBlossom` usw.), denn Lesen verändert das Wort nicht.
- Jeder Zustand hat das Merkmal `accepting`: `true` (Ja), `false` (Nein) oder **fehlt** (noch nicht entschieden). Was „fehlt“ bedeutet, regelt die Hilfestufe.

Ablauf eines Laufs, in allen Hilfestufen gleich:

1. **Vor jedem Schritt** wird geprüft, ob das Wort zu Ende gelesen ist (`rockFront` im aktuellen Snapshot). Diese Endprüfung ist **kein Schritt**. Ist das Wort zu Ende, endet der Lauf:
   - `accepting: true` → `haltedNormally`, Grund `endOfWord`, Urteil `accept`.
   - `accepting: false` → `haltedNormally`, Grund `endOfWord`, Urteil `reject`.
   - `accepting` fehlt → in Hilfestufe 1 und 2 `error` mit `END_OF_WORD_UNDECIDED` und **ohne Urteil** („Das Wort ist zu Ende. Zustand ‚A‘ weiß nicht, ob dann Ja oder Nein gilt.“). Ab Hilfestufe 3 gilt `reject`.
2. Sonst liest der Panda das Zeichen und sucht die passende Transition. **Passt keine:**
   - in Hilfestufe 1 bis 3 → `error` mit `NO_MATCHING_TRANSITION`, wie im Mealy-Modus. Diese Meldung kennen die Lernenden aus den Kapiteln 1 bis 7.
   - in Hilfestufe 4 (stilles Nein) → `haltedNormally`, Grund `noRule`, Urteil `reject`. Der Rest des Wortes wird nicht mehr gelesen. Der Debugger sagt: „In ‚A‘ gibt es keine Regel für ‚weiß‘. Also: Nein.“
3. Sonst folgt ein normaler atomarer Schritt nach `game-semantics.md` §6: Transition wählen, `move` ausführen, Folgezustand setzen.

Ein Wort der Länge `n` braucht also **höchstens `n` Schritte**. Jeder Lauf endet sicher. `maxSteps` wird nicht gespeichert, die Engine setzt intern `n` ein.

| Ausgang | Akzeptor-Modus |
|---|---|
| `haltedNormally` + `verdict: accept` / `reject`, Grund `endOfWord` | regulärer Ausgang, das Wort ist zu Ende gelesen |
| `haltedNormally` + `verdict: reject`, Grund `noRule` | nur in Hilfestufe 4: stilles Nein |
| `error` / `END_OF_WORD_UNDECIDED` | nur in Hilfestufe 1 und 2: Wortende in einem unentschiedenen Zustand |
| `error` / `NO_MATCHING_TRANSITION` | nur in Hilfestufe 1 bis 3: fehlende Regel |
| `error` / `BLOCKED_BY_ROCK` | unmöglich, weil die Endprüfung vor dem Schritt liegt |
| `stepLimitExceeded` | unmöglich |
| `stoppedByUser` | möglich, ergibt **kein Urteil** und nie einen Erfolg |

**Abschluss eines Levels:** Ein Level ist abgeschlossen, wenn alle Beispielwörter richtig beurteilt sind. In den Hilfestufen 1 bis 3 gilt zusätzlich: Kein Zustand hat eine offene Wortende-Regel oder ein Zeichen ohne Regel. Sonst meldet die App „Alle Wörter richtig. Noch offen: Was gilt in ‚B‘ bei ‚leer‘?“. Begründung: In diesen Stufen ist genau das Durchdenken jedes Falls das Lernziel. Die Beispielwörter allein erreichen nicht jeden Fall.

### 3.4 Hilfestufen: vom ausführlichen Automaten zum klassischen DEA

Der Akzeptor-Modus hat **vier Hilfestufen**. Jede Stufe nimmt genau ein Stück Gerüst weg. Das Modell der Daten ist in allen Stufen dasselbe, es ändern sich nur Darstellung und Strenge.

| Hilfestufe | Kennung | Vorwärts-Schritt | Wortende | Fehlende Regel | Formales Gegenstück |
|---|---|---|---|---|---|
| **1 Alles sichtbar** | `explicit` | an jeder Kante sichtbar, gesperrt | Wortende-Regel in jedem Zustand, Pflicht | Fehler beim Lauf, Abschluss erst ohne Lücke | DEA mit Endmarke ⊣: δ(q, ⊣) ∈ {Ja, Nein} |
| **2 Lesen heißt vorwärts** | `readsForward` | ausgeblendet | Wortende-Regel, Pflicht | wie Stufe 1 | wie Stufe 1 |
| **3 Ja-Zustände** | `acceptingStates` | ausgeblendet | Doppelkreis, ohne Markierung heißt es Nein | wie Stufe 1 | vollständiger DEA mit Endzustandsmenge F |
| **4 Klassischer DEA** | `classic` | ausgeblendet | Doppelkreis | **stilles Nein** | partieller DEA: fehlende Übergänge führen in eine gedachte Falle |

Die Reihenfolge folgt dem Wunsch des Projektinhabers: Erst fällt die immer gleiche Aktion weg. Sie trägt keine Information. Dann wird die Wortende-Regel zur Markierung des Zustands. Zuletzt darf man fehlende Fälle weglassen. Der Fangzustand muss vorher bekannt sein (Stufe 3, L38). Dann versteht man das stille Nein als Abkürzung für eine Falle, die man nicht mehr hinschreibt.

**Darstellung je Stufe:**

| Ort | Stufe 1 | Stufe 2 | Stufe 3 | Stufe 4 |
|---|---|---|---|---|
| **Graph, Kante** | „Blüte → vorwärts“ (Aktion blass, mit Schloss, Tooltip „Beim Lesen geht der Panda immer ein Feld weiter.“) | „Blüte“ | „Blüte“ | „Blüte“ |
| **Graph, Wortende** | **Wortende-Fähnchen** an jedem Zustand: kurzer Pfeil nach außen mit „Ende: Ja“, „Ende: Nein“ oder gestrichelt „Ende: ?“. Antippen schaltet um. | wie Stufe 1 | **Doppelkreis** für Ja-Zustände, keine Fähnchen | Doppelkreis |
| **Tabelle, Zellen** | „vorwärts, weiter mit B“ | „weiter mit B“ | „weiter mit B“ | „weiter mit B“ oder leer: „– (Nein)“ |
| **Tabelle, Spalte „bei Wortende“** | Auswahl „Ja“, „Nein“ oder „?“ | wie Stufe 1 | dieselbe Spalte als Schalter „Ja-Zustand“ | wie Stufe 3 |
| **Debugger am Ende** | Die benutzte Wortende-Regel leuchtet auf wie eine benutzte Regel: „Wort zu Ende. In ‚gerade‘ gilt: Ja.“ | wie Stufe 1 | „Wort zu Ende. ‚gerade‘ ist ein Ja-Zustand, also: Ja.“ | zusätzlich beim stillen Nein: „Keine Regel für ‚leer‘. Also: Nein.“ |
| **Hilfe** (ADR-038) | erklärt Zeichen, Vorwärts, Wortende-Regel | erklärt, warum „vorwärts“ fehlt | erklärt den Doppelkreis | erklärt das stille Nein und den eingesparten Fangzustand |

Das Wortende-Fähnchen ersetzt bewusst gemeinsame Knoten „Ja“ und „Nein“ mit Kanten von jedem Zustand. Solche Kanten würden sich kreuzen und den Graphen überladen (Nachteil von Variante 2). Das Fähnchen gehört sichtbar zu **seinem** Zustand. In Stufe 3 wird es zum Doppelkreis, ohne dass sich der Graph umordnet.

**Übergang zwischen den Stufen im Lernpfad:** Ändert sich die Hilfestufe von einem Level zum nächsten, zeigt das Level beim ersten Öffnen eine Karte „Neu in diesem Level“. Sie zeigt den gleichen kleinen Automaten vorher und nachher, zum Beispiel ein Fähnchen „Ende: Ja“ und daneben den Doppelkreis, mit einem Satz Erklärung. Die Karte steht danach in der Hilfe.

### 3.5 Umstellen: für Lernende, für Level-Autoren, in der Sandbox

„Einfach umstellen“ hat drei Seiten. Für alle gilt: **Ein Feld genügt**, und der Automat bleibt beim Umstellen erhalten.

**Level-Autoren** setzen im Level ein Feld `acceptor.stage` (Hilfestufe). Im Leveleditor ist das eine Auswahl mit den vier Stufen und ihrer Kurzbeschreibung. Mehr ist nicht nötig. Eine reine Core-Funktion `acceptorRules(stage)` leitet daraus alle Einzelregeln ab: `showReadMove`, `endOfWord: 'decide' | 'defaultReject'`, `missingRule: 'error' | 'reject'` und `completeToFinish`. Es gibt also genau eine Stelle, an der die Stufen definiert sind. Engine, Checker, Diagnosen und UI fragen nur diese Funktion. Die Stufen der eingebauten Level lassen sich verschieben, indem man `stage` in `builtin-levels.json` ändert, ohne Code.

**Lernende** können **Hilfen dazuschalten**, aber nie unter die Stufe des Levels gehen. Der Schalter „Mehr Hilfe anzeigen“ im Programmbereich zeigt:

- den Vorwärts-Schritt an jeder Kante,
- die Wortende-Fähnchen statt der Doppelkreise (es sind dieselben Daten, man kann sie dort auch bearbeiten),
- in Stufe 4 das stille Nein: Fehlende Regeln erscheinen gestrichelt als „→ Nein“.

Der Schalter ändert nur die Darstellung, nie das Ergebnis eines Laufs. Er ist eine Geräteeinstellung wie die Animationsgeschwindigkeit. Er gehört nicht zum Projekt und ändert keinen Hash. Hilfen unter die Stufe des Levels auszublenden ist nicht vorgesehen. Sonst könnte man in Stufe 1 die Wortende-Regeln übergehen, um die es dort geht (offene Frage F11).

**Sandbox** (ab Ausbaustufe 2, F7): Die Hilfestufe ist eine Auswahl im Programmbereich und wird im Projekt gespeichert. Beim Wechsel bleibt der Automat erhalten:

| Wechsel | Was passiert |
|---|---|
| 1 ↔ 2 | nur Darstellung |
| 2 → 3 | Entschiedene Wortende-Regeln werden zu Markierungen. Offene („?“) zählen ab jetzt als Nein. |
| 3 → 2 | Markierungen werden zu Wortende-Regeln. Zustände ohne Markierung zeigen „Nein“, weil der Editor in Stufe 3 und 4 `accepting: false` ausdrücklich speichert. |
| 3 → 4 | Nichts ändert sich. Fehlende Regeln sind ab jetzt erlaubt. |
| 4 → 3 | Fehlende Regeln melden `ACCEPTOR_INCOMPLETE`. Ein Knopf **„Fangzustand ergänzen“** legt einen Zustand „Falle“ an: kein Ja-Zustand, eine Regel „egal → Falle“. Alle fehlenden Fälle führen dorthin. Die Sprache bleibt dabei gleich, und man kann den Schritt rückgängig machen. |

Der Knopf „Fangzustand ergänzen“ steht auch in Leveln der Stufen 1 bis 3 bereit, sobald Regeln fehlen. Er folgt dem Muster von „In Einzelschritte aufteilen“ (PD-011): sichtbar, ein Klick, rückgängig zu machen, nie automatisch.

**Speicherung des Merkmals `accepting`:** In Stufe 1 und 2 legt der Editor neue Zustände **ohne** `accepting` an („?“), denn dort soll man entscheiden. In Stufe 3 und 4 legt er sie mit `accepting: false` an. Die kanonische Form behält bei Akzeptoren `accepting: false`, weil es „entschieden: Nein“ bedeutet. Bei Mealy-Automaten gibt es das Feld nicht (`ACCEPTING_ON_MEALY`).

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
- PD-007 erlaubt höchstens 10 Testwelten. Für Sprachen reicht das nicht. Vorschlag für Akzeptor-Level: **bis zu 63 Beispielwörter**. Bei zwei Zeichen sind das genau alle Wörter bis Länge 5 (1 + 2 + 4 + 8 + 16 + 32). Bei drei Zeichen gibt es 40 Wörter bis Länge 3. Die Liste ist kompakt, Tabs wie bei Testwelten passen nicht.

### 4.2 Zusatzwörter bis Länge n

Ein Wunsch ist, alle Wörter bis zu einer Länge `n` automatisch zu erzeugen. Woher käme dann das erwartete Urteil?

- **Aus einer versteckten Referenzlösung?** Nein. Referenzlösungen gehören nicht ins Levelpaket (PD-003), und versteckte Prüfungstests sind ein Nicht-Ziel von v1.
- **Aus einer Sprachbeschreibung, die die Engine auswertet** (Muster, regulärer Ausdruck)? Das wäre eine eigene kleine Sprache mit Parser. Siehe Ausschlüsse in Abschnitt 6.
- **Empfehlung:** Erzeugt wird nur **im Leveleditor**. „Wörter bis Länge n ergänzen“ legt alle fehlenden Wörter an (n ≤ 5 bei zwei Zeichen, n ≤ 3 bei drei Zeichen). Ihr Urteil setzt die Autorin von Hand, oder der Editor übernimmt es aus einem eigenen Akzeptor in ihrem Projekt. Gespeichert wird eine **explizite, sichtbare Liste**. Zur Laufzeit wird nichts erzeugt.

### 4.3 Sprache des eigenen Automaten ansehen

Zusätzlich gibt es ein Werkzeug zum Erkunden, **„Was dein Automat sagt“**. Es lässt den Automaten der Lernenden über alle kurzen Wörter laufen: bis Länge 4 bei zwei Zeichen (31 Wörter), bis Länge 3 bei drei Zeichen (40 Wörter). Jedes Wort braucht höchstens 4 Schritte, das Ergebnis ist sofort da. Es erscheint in zwei Spalten: „sagt Ja“ und „sagt Nein“. Erwartete Urteile braucht das Werkzeug nicht. So wird „Sprache = Menge der akzeptierten Wörter“ sichtbar, und Lernende finden selbst Gegenbeispiele. Längere Wörter prüft man mit „Eigenes Wort testen“ (Abschnitt 2.3).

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
export const SENSORS = ['rockFront', 'rockLeft', 'rockRight', 'bonsaiFront', 'onBlossom', 'blossomKind'] as const
export const BLOSSOM_KINDS = ['pink', 'white'] as const          // 'pink' = Standardsorte
export type BlossomKind = (typeof BLOSSOM_KINDS)[number]
export type SensorValue = boolean | 'none' | BlossomKind
export const SENSOR_DOMAINS: Readonly<Record<SensorId, readonly SensorValue[]>> // blossomKind: none, pink, white
export type ConditionValue = SensorValue | 'any'

export interface BlossomCell extends Cell { readonly kind?: BlossomKind }  // fehlt = 'pink'
// World.blossoms: readonly BlossomCell[]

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
  readonly selectedSensors: readonly SensorId[]   // acceptor: genau ['blossomKind']
  readonly accepting?: boolean                    // nur acceptor; fehlt = noch nicht entschieden
}

export type WordSymbol = 'none' | BlossomKind
export type Word = readonly WordSymbol[]
export type Verdict = 'accept' | 'reject'
export type LevelMode = 'program' | 'direct' | 'acceptor'
export type AcceptorStage = 'explicit' | 'readsForward' | 'acceptingStates' | 'classic'
export interface AcceptorRules {
  readonly showReadMove: boolean
  readonly endOfWord: 'decide' | 'defaultReject'
  readonly missingRule: 'error' | 'reject'
  readonly completeToFinish: boolean
}
export function acceptorRules(stage: AcceptorStage): AcceptorRules   // einzige Definition der Stufen
```

- **Sensor mit drei Werten:** Sensorwerte sind heute `boolean`. Neu ist `SENSOR_DOMAINS`. Alle Stellen, die heute mit `2^k` Belegungen rechnen (Abdeckung, Überschneidung, Tabelle), rechnen dann mit dem Produkt der Wertebereiche. `blossomKind` steht in der kanonischen Sensorreihenfolge **am Ende**. Vorhandene Automaten behalten so ihre Hashes.
- `src/core/word.ts` (neu): `wordWorld(word): World` und `readWord(world): Word | undefined`. Die zweite Funktion dient Anzeige und Tests.
- `src/core/automaton.ts`: validiert je nach `kind` und, bei Akzeptoren, mit dem Kontext `{ alphabet, stage }` aus Level oder Sandbox-Projekt (Abschnitt 5.2). `transitionsOverlap`, `sensorAssignments` und die Erreichbarkeit werden wiederverwendet.
- `src/simulation/run.ts` und `headless.ts`: Endprüfung vor jedem Schritt und Behandlung fehlender Regeln nach `acceptorRules` (3.3). Das Laufergebnis enthält zusätzlich `haltReason: 'stopState' | 'endOfWord' | 'noRule'` und `verdict?`.
- `src/simulation/step.ts`: Der Schritt selbst ändert sich nicht. Ein Akzeptor-Schritt ist ein gewöhnlicher Schritt mit einer `move`-Aktion. Neu ist nur der Sensor `blossomKind` in der Sensorauswertung.
- `src/simulation/history.ts`: Snapshots tragen die Leseposition (Index im Wort), damit der Debugger exakt rückwärts gehen kann (ADR-028).
- `src/core/automaton-commands.ts`: neu `addTrapState(a, ids, alphabet)` für „Fangzustand ergänzen“ (3.5), nach dem Muster von `splitActions`.
- **Kanonische Form und Hashes (ADR-020):** Standardwerte (`kind: 'mealy'`, Blütensorte `pink`) lässt die kanonische Form weg. Dann bleiben alle vorhandenen Automaten-, Welt- und Level-Hashes gleich, und vorhandene Testergebnisse bleiben gültig. `accepting: false` bleibt bei Akzeptoren erhalten (3.5).

### 5.2 Diagnosen (neue Codes, nur ergänzt, nie umbenannt)

| Code | Schwere | Phase / Ort | Bedeutung |
|---|---|---|---|
| `ACCEPTOR_SENSOR_NOT_ALLOWED` | Fehler | Automat, Phase 1 | Ein Zustand wählt andere Sensoren als genau `blossomKind` |
| `ACCEPTOR_ACTION_NOT_ALLOWED` | Fehler | Automat, Phase 1 | Die Aktion einer Transition ist nicht genau `move` |
| `ACCEPTOR_STOP_NOT_ALLOWED` | Fehler | Automat, Phase 1 | Transition nach `STOP` in einem Akzeptor |
| `ACCEPTING_ON_MEALY` | Fehler | Automat, Phase 1 | `accepting` an einem Zustand eines Mealy-Automaten |
| `SYMBOL_NOT_IN_ALPHABET` | Warnung | Automat mit Kontext | Eine Regel nennt ein Zeichen, das im Alphabet des Levels nicht vorkommt; sie greift nie |
| `ACCEPTOR_INCOMPLETE` | Warnung | Automat, Phase 2, nur Stufe 1–3 | Für ein Zeichen in einem Zustand fehlt die Regel (`stateId`, `symbol`); bietet „Fangzustand ergänzen“ an |
| `END_OF_WORD_UNDECIDED` | Warnung | Automat, Phase 2, nur Stufe 1–2 | Ein Zustand hat noch keine Wortende-Regel (`stateId`); zugleich Laufzeitfehler, wenn ein Wort dort endet |
| `NO_ACCEPTING_STATE` | Warnung | Automat, Phase 2 | Kein akzeptierender Zustand ist erreichbar, der Automat sagt immer Nein |
| `AUTOMATON_KIND_MISMATCH` | Fehler | Levelprüfung | Die Art des Automaten passt nicht zum `mode` des Levels |
| `DUPLICATE_WORD` | Fehler | Level | Dasselbe Beispielwort steht zweimal in der Liste |
| `NO_POSITIVE_EXAMPLE` / `NO_NEGATIVE_EXAMPLE` | Warnung | Level | Die Sprache ist nur einseitig belegt |

- `ACCEPTOR_INCOMPLETE` und `END_OF_WORD_UNDECIDED` sind **Warnungen**, keine Fehler. Das ist eine Änderung gegenüber der ersten Fassung. So kann man auch einen halb fertigen Automaten schon an einzelnen Wörtern ausprobieren, wie im Mealy-Modus bei `INCOMPLETE_COVERAGE`. Den Abschluss in den Stufen 1 bis 3 verhindern sie trotzdem (3.3).
- Im Akzeptor-Modus entfallen `STOP_UNREACHABLE` und `INCOMPLETE_COVERAGE`. Schweregrade bleiben pro Code fest. Die Hilfestufe entscheidet nur, **ob** ein Code gemeldet wird.
- Wortlänge (≤ 40) und Wortanzahl (≤ 63) melden `LIMIT_EXCEEDED` mit `wordLengthMax` bzw. `wordsMax`.
- Jeder neue Code bekommt `diagnostic.<CODE>.title/detail` (vorhandener i18n-Test). Graph und Tabelle zeigen die Diagnosen an denselben Elementen (PD-006). `END_OF_WORD_UNDECIDED` steht am Wortende-Fähnchen bzw. in der Spalte „bei Wortende“.

### 5.3 Level-Schema, Erfolg und Ergebnis

Vorschlag für ein Akzeptor-Level:

```json
{
  "format": "panda-garden-level", "schemaVersion": 2,
  "id": "L37-gerade-bluetenzahl", "revision": 1, "mode": "acceptor",
  "metadata": { "title": "Gerade viele Blüten", "difficulty": 3,
                "description": "Sag Ja, wenn im Beet gerade viele Blüten liegen.",
                "languageNotation": "{ w | Anzahl B in w ist gerade }" },
  "acceptor": { "alphabet": ["none", "pink"], "stage": "acceptingStates" },
  "words": [
    { "id": "w0", "word": [], "expected": "accept" },
    { "id": "w1", "word": ["pink"], "expected": "reject" },
    { "id": "w2", "word": ["pink", "none", "pink"], "expected": "accept" }
  ],
  "hints": ["..."]
}
```

- Bei `mode: "acceptor"` ersetzen `acceptor` und `words[]` das Feld `testCases[]`. Das regelt `oneOf` im Schema. Kriterien wie `pandaAt` ergeben für Beete keinen Sinn. Ein eigenes Feld `expected` ist klarer als ein Kriterium `{type: "verdict"}` neben dem dann sinnlosen Pflichtkriterium `haltedNormally`.
- `acceptor.alphabet` enthält immer `none` und mindestens eine Blütensorte. Bei `["none", "pink"]` heißen die Zeichen in der UI „leer“ und „Blüte“, bei drei Zeichen „leer“, „rosa“ und „weiß“.
- `acceptor.stage` ist die Hilfestufe (3.4). Ein Wechsel der Stufe ändert Abschlussregeln und erzeugt deshalb eine neue Revision (ADR-037).
- Das erste Wort der Liste ist das **Hauptwort**. Es wird beim Öffnen gezeigt (entspricht `role: main`). Alle Wörter sind Pflicht (`completed` nach PD-004 erst, wenn alle bestanden sind und, in Stufe 1 bis 3, kein Fall offen ist).
- Ergebnis je Wort (Ergänzung zu `diagnostics-and-run-status.md` §8): `pass` bei Urteil = erwartetes Urteil, sonst `fail` mit `verdictMismatch: { expected, actual }`. Ein Lauf ohne Urteil (`error`) ist `fail` mit dem Fehlercode. `cancelled` bleibt wie bisher.
- Das Projekt (`project-v1`) trägt den Automaten mit `kind` und, in der Sandbox, Alphabet und Hilfestufe. Das Automaten-Schema (`automaton-v1.schema.json`) erhält `kind` und `accepting`, das Welt-Schema `blossoms[].kind`.

### 5.4 Schemaversion und Migration (ADR-012, ADR-021)

- ADR-035 hat neue optionale Felder noch in v1 aufgenommen, weil v1 unveröffentlicht war. Inzwischen gibt es den Release-Kandidaten `1.0.0-rc.1`. Ein neuer `mode`-Wert und eine neue Form der Testfälle würden ältere Installationen mit einer unklaren `SCHEMA_VIOLATION` scheitern lassen.
- **Empfehlung:** Level, Automat, Projekt, Paket und Backup bekommen Schemaversion 2. Die Migration `migrate<Format>V1ToV2` ist für alle vorhandenen Daten eine Identität plus neue Versionsnummer, mit Vorher-/Nachher-Fixtures in `fixtures/migrations/`. Ältere App-Versionen lehnen v2 dann klar mit `UNSUPPORTED_SCHEMA_VERSION` ab.
- **Blütensorten gleich mit in v2:** Auch wenn Kapitel 9 später kommt, gehören `blossoms[].kind`, der Sensor `blossomKind` und `acceptor.alphabet` schon in Schemaversion 2. Sonst bräuchte Kapitel 9 eine weitere Formatversion mit eigener Migration.
- Der Projektinhaber hat die Empfehlung „nach 1.0, als M9“ angenommen (F8). Eine v1-Erweiterung entfällt damit.

### 5.5 Level-Checker (`src/simulation/level-checker.ts`)

- `checkLevel` verzweigt nach `levelMode`. Neu ist `checkWord(automaton, entry, rules)`: Es erzeugt mit `wordWorld` die Welt, lässt den Automaten nach `acceptorRules(stage)` laufen und vergleicht das Urteil. Bei falschem Urteil liefert es `fail` mit `verdictMismatch`.
- Vor dem Lauf prüft der Checker die Automatenart (`AUTOMATON_KIND_MISMATCH`). Nach allen Wörtern prüft er in Stufe 1 bis 3 die Abschlussregel (3.3).
- Neu ist `languageSample(automaton, alphabet, maxLength, rules)` für die Ansicht „Was dein Automat sagt“ (4.3), ebenfalls rein und headless.

### 5.6 UI

| Bereich | Änderung |
|---|---|
| **Übergangstabelle** (Haupteditor auf Telefonen, ADR-010) | Klassische DEA-Tabelle: eine Zeile je Zustand, Spalten „Start“, eine Spalte je Zeichen des Alphabets („bei Blüte →“, „bei leer →“ bzw. „bei rosa“, „bei weiß“, „bei leer“) mit Auswahl des Folgezustands, Spalte „bei Wortende“. Inhalt der Zellen und der Wortende-Spalte je Hilfestufe nach 3.4. Kein Sensor-Picker. „egal“ erscheint als zusammengefasste Zelle. |
| **Graph** (React Flow, ADR-009) | Je Hilfestufe Wortende-Fähnchen oder Doppelkreis, Vorwärts an der Kante sichtbar oder nicht (3.4). Startpfeil wie bisher, kein Stopp-Knoten. Parallele Kanten zum selben Ziel werden zu einer Kante mit „rosa, weiß“ zusammengefasst. Das automatische Layout (ADR-039) ordnet die Fähnchen nicht um. Tabelle und Graph bearbeiten **ein gemeinsames Modell**. |
| **Debugger** | Wortleiste über der Welt: gelesener Teil abgeblendet, aktuelles Zeichen markiert (Lesekopf), Rest normal, bei langen Wörtern umgebrochen. Pfad der Zustände `gerade –B→ ungerade –.→ ungerade`. Meldung am Ende je Hilfestufe (3.4). Beim stillen Nein bleibt der ungelesene Rest sichtbar. Einzelschritt und Rückwärtsschritt wie bisher. |
| **Welt** | Bei Beeten breiter als die Ansicht folgt die Kamera dem Panda (2.3). Zwei Blütensorten in gleicher Größe (2.4). |
| **Lernmodus** | Liste der Beispielwörter statt Testwelt-Reitern, mit erwartetem Urteil, Ergebnis und „Debuggen“. „Alle Wörter testen“ statt „Alle Welten testen“. Werkzeuge „Was dein Automat sagt“ und „Eigenes Wort testen“. Schalter „Mehr Hilfe anzeigen“ (3.5). Karte „Neu in diesem Level“ beim Stufenwechsel. |
| **Leveleditor** | **Wort-Editor statt Welteditor:** je Zeichen des Alphabets ein Knopf, dazu „Zeichen löschen“, Schalter für Ja/Nein, „Wörter bis Länge n ergänzen“. Auswahl von Alphabet und Hilfestufe. Die Vorschau zeigt die erzeugte Welt. Moduswahl erweitert um „Sprache erkennen (Akzeptor)“. Ein Moduswechsel nach begonnener Arbeit erzeugt eine neue Revision. |
| **Welteditor** (Mealy) | Das Werkzeug „Blüte“ bekommt eine Sortenwahl „rosa“ / „weiß“. |
| **Sandbox** | Ausbaustufe 2: Auswahl der Automatenart. Im Akzeptor-Modus ersetzt eine Worteingabe den Welteditor. Auswahl von Alphabet und Hilfestufe (3.5). |
| **Rückmeldungen** (ADR-035) | „Fast!“ mit dem Gegenbeispiel oder dem noch offenen Fall. Bei vollständigem Erfolg der übliche Abschluss mit Konfetti. Keine Punkte oder Sterne (PD-009). |

Der Wechsel zwischen Mealy und Akzeptor in einem bestehenden Projekt ist **nicht** vorgesehen. Die Art wird beim Anlegen festgelegt, Konvertierung wäre unnötige Komplexität. Der Wechsel der **Hilfestufe** ist dagegen jederzeit möglich (3.5).

### 5.7 Lernpfad: Kapitel 8 „Wörter und Sprachen“ und Kapitel 9 „Bunte Beete“

Kapitel 8 folgt nach „Labyrinthe“ im Hauptweg (F1 angenommen). Kapitel-Intro: „Der Panda liest ein Beet und sagt am Ende Ja oder Nein.“ Die Hilfestufe steigt innerhalb des Kapitels nur an.

| Nr. | Level-ID (Vorschlag) | Sprache | Modus / Hilfestufe | Referenz-DEA | Neue Begriffe |
|---|---|---|---|---|---|
| 1 | `L33-ja-oder-nein` | enthält eine Blüte (Urteil per Blickrichtung) | Mealy (Brücke) | 2 Zustände + `STOP` | Wort, Zeichen |
| 2 | `L34-das-erste-zeichen` | beginnt mit Blüte | Stufe 1 | 3 (Start, Ja-Falle, Nein-Falle) | Akzeptor, Wortende-Regel |
| 3 | `L35-irgendwo-eine-bluete` | enthält mindestens eine Blüte | Stufe 1 | 2 | Sprache |
| 4 | `L36-das-letzte-zeichen` | endet auf Blüte | Stufe 2 | 2 | Lesen heißt vorwärts; Antwort erst am Ende |
| 5 | `L37-gerade-bluetenzahl` | gerade Anzahl Blüten (leeres Wort: Ja) | Stufe 3 | 2 | akzeptierender Zustand (Doppelkreis), leeres Wort |
| 6 | `L38-keine-zwei-luecken` | keine zwei leeren Felder nebeneinander | Stufe 3 | 3 (davon ein Fangzustand) | Fangzustand |
| 7 | `L39-nur-blueten` | nur Blüten, keine Lücke | Stufe 4 | 1 (statt 2 mit Fangzustand) | stilles Nein |
| 8 (Knobel) | `L40-genau-zwei-blueten` | genau zwei Blüten | Stufe 4 | 3 | Gegenbeispiel |
| 9 (Knobel) | `L41-abwechselnd` | Blüte und leer wechseln sich immer ab | Stufe 4 | 3 | – |

L39 zeigt den Gewinn des stillen Neins direkt: In Stufe 3 bräuchte diese Sprache einen Fangzustand für „leer“. Mit stillem Nein reicht ein einziger Ja-Zustand mit der Regel „Blüte → bleib hier“. Die Karte „Neu in diesem Level“ zeigt beide Lösungen nebeneinander.

Kapitel 9 „Bunte Beete“ führt den Sensor „Blüte?“ ein (2.4). Es kann später als eigener Schritt kommen (7.1).

| Nr. | Level-ID (Vorschlag) | Aufgabe / Sprache | Modus / Hilfestufe | Referenz | Neue Begriffe |
|---|---|---|---|---|---|
| 1 | `L42-nur-die-weissen` | Pflücke in einer Reihe nur die weißen Blüten, dann halte an | Mealy | 1 Zustand + `STOP` | Sensor „Blüte?“, Blütensorte |
| 2 | `L43-eine-weisse-dabei` | enthält eine weiße Blüte | Stufe 3 | 2 | drittes Zeichen; die Tabelle hat drei Spalten |
| 3 | `L44-nach-weiss-kein-rosa` | nach einer weißen Blüte kommt keine rosa mehr | Stufe 4 | 2 | – |
| 4 | `L45-keine-gleichen-nachbarn` | zwei gleiche Blüten liegen nie direkt nebeneinander | Stufe 4 | 3 | – |
| 5 (Knobel) | `L46-zwei-mal-gerade` | gerade viele rosa **und** gerade viele weiße Blüten | Stufe 4 | 4 | zwei Dinge zugleich merken |

L43 geht bewusst auf Stufe 3 zurück. Mit dem neuen Zeichen soll man jeden Fall einmal vollständig hinschreiben und die dritte Spalte sehen. Die Regel „Stufe steigt nur an“ gilt deshalb **je Kapitel**.

Beispiel L37 (Stufe 3), Graph und Tabelle:

```
          leer                    leer
         +----+                  +----+
         v    |      Blüte       v    |
  --> (( gerade )) ----------> ( ungerade )
                  <----------
                     Blüte
```

| Zustand | Start | bei Blüte | bei leer | Ja-Zustand |
|---|---|---|---|---|
| gerade | ja | weiter mit ungerade | weiter mit gerade | ja |
| ungerade | | weiter mit gerade | weiter mit ungerade | nein |

Derselbe Automat in Stufe 1, zum Vergleich:

```
             leer → vorwärts                    leer → vorwärts
               +----+                              +----+
               v    |     Blüte → vorwärts         v    |
  -->   ( gerade ) ------------------------->  ( ungerade )
           |       <-------------------------      |
           v          Blüte → vorwärts             v
       Ende: Ja                                Ende: Nein
```

- Jedes Level erhält einen Referenzautomaten (PD-003), eine Panda-Zeile und mindestens zwei gestufte Tipps (ADR-035).
- Die Abdeckungsregeln aus PD-008 (alle Aktionen und Sensoren, Torus-Randübertritt) gelten weiter **nur für Mealy-Level**. Akzeptor-Referenzen zählen dafür nicht. Der Sensor `blossomKind` muss von mindestens einer Mealy-Referenz genutzt werden (L42).
- Für die neuen Kapitel ändert sich nur `learn-path.json`; die Lernpfad-Karte wird berechnet (ADR-035).

### 5.8 Lexikon und Glossar

- `src/content/glossary.json` (Lexikon): neue Einträge `wort`, `zeichen`, `alphabet`, `sprache`, `akzeptor`, `wortende-regel`, `akzeptierender-zustand`, `wortende`, `leeres-wort`, `fangzustand`, `stilles-nein`, `gegenbeispiel`, `bluetensorte`.
- `docs/development/glossary.md` (Entwickler-Glossar): Wort `word`, Zeichen `symbol` (`none`/`pink`/`white`), Alphabet `alphabet`, Sprache `language`, Akzeptor `acceptor` (`kind: 'acceptor'`), akzeptierender Zustand / Ja-Zustand `accepting`, Wortende-Regel (Darstellung von `accepting` in Stufe 1–2), Urteil `verdict` (`accept`/`reject`), Beispielwort `words[]`, Hauptwort, Wortende `endOfWord`, stilles Nein `noRule`, Hilfestufe `stage` / `acceptorRules`, Fangzustand `trapState` (nur Doku und Befehl `addTrapState`, kein Feld), Blütensorte `BlossomKind`, Sensor „Blüte?“ `blossomKind`.
- **Begriffsabgrenzung:** „Stopp“ bleibt ausschließlich der Mealy-Stop-Zustand. Im Akzeptor-Modus heißt es „Wort zu Ende gelesen“, nicht „Stopp“. „Hilfestufe“ (3.4) ist etwas anderes als „Ausbaustufe“ (Reihenfolge der Umsetzung, 7.1).

### 5.9 Tests

- **Golden:** neu `fixtures/golden/acceptor-cases.json`. Es enthält:
  - `wordWorld` für das leere Wort, Länge 1 und Länge 40,
  - Läufe mit Urteil in allen vier Hilfestufen,
  - die Grenze „Endprüfung kein Schritt“,
  - `END_OF_WORD_UNDECIDED` und `NO_MATCHING_TRANSITION` in Stufe 1 bis 3 und das stille Nein in Stufe 4,
  - Rückwärtsschritt über das Wortende,
  - alle neuen Diagnosecodes. Fehlercodes werden als sortierte Menge verglichen.
- **Sensor „Blüte?“:** Golden-Fälle in `automaton-cases.json` und `engine-cases.json` für alle drei Werte, Abdeckung mit drei Werten, `pickBlossom` jeder Sorte, `placeBlossom` pflanzt rosa, `blossomAt` mit und ohne `kind`.
- **Referenzlevel:** `tests/golden/reference-levels.test.ts` lässt jeden Akzeptor-Referenzautomaten gegen alle Beispielwörter laufen, mit der Hilfestufe seines Levels und ohne Warnung.
- **Qualitätstest gegen Schein-Level:** Die trivialen Automaten „immer Ja“ und „immer Nein“ müssen jedes eingebaute Akzeptor-Level **nicht bestehen**. Dazu kommt ein Test, dass jedes Level die Sprache seiner Beschreibung wirklich trennt. Er vergleicht die Referenz mit einem handgeschriebenen Prädikat im Test über alle Wörter bis Länge 6 (bei drei Zeichen bis Länge 4).
- **Hilfestufen:**
  - `acceptorRules` ist die einzige Quelle; ein Test prüft die Tabelle aus 3.4.
  - Eigenschaftstest: Für zufällige unvollständige Akzeptoren urteilt der Automat in Stufe 4 bei allen Wörtern bis Länge 6 genauso wie nach „Fangzustand ergänzen“ in Stufe 3.
  - Stufenwechsel nach 3.5 verliert keine Angabe (Hin- und Rückweg).
  - Inhaltstest: Innerhalb eines Kapitels steigt die Hilfestufe nie ab.
- **Unit:** Validierung je `kind` und Hilfestufe, Hash-Stabilität für vorhandene Mealy-Automaten und Welten ohne Blütensorte (5.1), Migrationen v1→v2 mit Fixtures, Welt höchstens `wordLengthMax + 2` breit.
- **E2E:** ein Akzeptor-Level vollständig in Tabelle und Graph lösen, je eines in Stufe 1 und Stufe 4; Wortende-Fähnchen umschalten; „Mehr Hilfe anzeigen“; „Fangzustand ergänzen“; Gegenbeispiel debuggen; ein Wort mit 40 Zeichen auf dem Telefon-Viewport 360 × 800; axe für alle neuen Ansichten.
- **Visuell:** Baselines für die zweite Blütensorte, die Wortleiste und den Graphen in Stufe 1 und Stufe 3.
- **Lern-Inhalte:** Lesbarkeit, Begriffe, Tipps wie in `tests/golden/learn-path.test.ts`.

### 5.10 Barrierefreiheit (PD-010) und i18n (ADR-023)

- Die Wortleiste hat eine Textalternative: „Wort: Blüte, leer, Blüte. Gelesen: 2 von 3 Zeichen. Zustand: ungerade.“ Änderungen im Einzelschritt meldet eine `aria-live`-Region.
- Ein Ja-Zustand ist **nicht nur** am Doppelkreis erkennbar. Er hat einen Text im zugänglichen Namen („gerade, Ja-Zustand“) und ein Symbol mit ausreichendem Kontrast. Das Wortende-Fähnchen ist ein Schalter mit Namen „Wortende in ‚gerade‘: Ja“.
- Die beiden Blütensorten unterscheiden sich in Form und Farbe. Ihr Name steht in der Textalternative der Welt.
- Urteil und Ergebnis stehen immer als Text da, Farbe kommt nur zusätzlich. Wort-Editor, Ja-Schalter, Fähnchen und „Mehr Hilfe anzeigen“ sind vollständig per Tastatur bedienbar, Touch-Ziele mindestens 44 × 44 px.
- Alle Texte laufen über i18n-Keys, zum Beispiel `symbol.none`, `symbol.blossom`, `symbol.pink`, `symbol.white`, `sensor.blossomKind`, `verdict.accept`, `verdict.reject`, `acceptor.stage.<stage>`, `acceptor.endOfWord`, `acceptor.moreHelp`, `automaton.kind.acceptor`, `word.empty` („leeres Wort“). Codekennungen bleiben englisch. Die Kurzschreibweise `B.B` gibt es nur in der Doku. Die UI zeigt Symbole und Wörter.

---

## 6. Optionale Erweiterungen und bewusste Ausschlüsse

**Optional, später, jeweils eigene Entscheidung:**

| Erweiterung | Nutzen | Hinweis |
|---|---|---|
| Level-Typ „Gegenbeispiel finden“ | Lernende bekommen einen fehlerhaften Automaten und legen ein Wort, bei dem er falsch entscheidet. | braucht ein Urteil ohne Referenz, z. B. per expliziter Liste; „Eigenes Wort testen“ ist die Vorstufe |
| Beweisende Prüfung mit Zustandsgrenze (4.4) | „Sprache wirklich erkannt“ statt „Beispiele richtig“ | nur mit Zustandsgrenze im Level; Gefahr einer versteckten Prüfung |
| Äquivalenzprüfung gegen die Referenz, nur in der CI | prüft, ob die Beispielliste die Sprache ausreichend trennt | betrifft nur die Qualität der Inhalte, nicht die Lernenden |
| Dritte Blütensorte (z. B. „rot“) | Alphabet mit vier Zeichen | ohne Formatänderung möglich (2.4) |
| Blütensorten im Mealy-Modus über L42 hinaus | etwa „sortiere die Blüten“ | `placeBlossom` pflanzt nur rosa; mehr bräuchte neue Aktionen |
| Akzeptor-Modus in der Sandbox | freies Experimentieren | Ausbaustufe 2 (F7) |

**Ausgeschlossen, mit Begründung:**

- **NEA:** Nichtdeterminismus widerspricht dem deterministischen, atomaren Schritt (ADR-003, ADR-007). Ein Debugger mit nur einem Pfad und eindeutigen Snapshots wäre nicht mehr möglich. Eine Darstellung als „mehrere Pandas zugleich“ wäre ein eigenes Projekt.
- **Reguläre Ausdrücke:** Sie bräuchten einen Parser und eine Auswertung, also eine eigene kleine Sprache. Sie haben keine Entsprechung in der Gartenwelt. `languageNotation` bleibt reiner Anzeigetext.
- **Minimierung, Produktautomat, Komplement als Algorithmen:** Inhalte der Oberstufe und Hochschule. Für die Zielgruppe ab 10 Jahren ist das zu viel. Höchstens als Tipp „Kannst du zwei Zustände zusammenlegen?“.
- **Kellerautomaten, Turingmaschinen:** Sie brauchen Speicher oder Schreiben und Lesen in beide Richtungen. Der Mealy-Modus mit `pickBlossom`/`placeBlossom` könnte auf dem endlichen Torus zwar ein Band nachbilden. Das wäre aber ein anderes Lernziel und bleibt bewusst draußen.
- **Moore-Automaten, ε-Übergänge:** Sie bringen hier keinen Lerngewinn.
- **Bonsai als Zeichen (Variante E):** `move` würde das Wort verändern; die Blütensorten lösen dasselbe Problem sauber.
- **Inventar für Blütensorten:** AGENTS.md schließt ein Inventar aus. Der Panda kann sich eine gepflückte Sorte nicht merken, außer in einem Zustand.

---

## 7. Aufwand, Risiken und offene Fragen

### 7.1 Grobe Aufwandsschätzung (Arbeitstage eines Coding-Agenten mit Prüfung)

| Paket | Inhalt | Aufwand |
|---|---|---|
| P0 Entscheidung | PD und ADR schreiben; `game-semantics.md`, `diagnostics-and-run-status.md`, `level-and-project-model.md`, PD-003/005/006/007 ergänzen | 1 |
| P1 Core und Simulation | Typen, Sensor mit drei Werten, Blütensorten, `wordWorld`, Validierung je Art und Stufe, `acceptorRules`, Endprüfung, stilles Nein, Urteil, Historie, Checker, `addTrapState`, Golden-Fixtures | 5–6 |
| P2 Formate | Schemas v2 mit Blütensorten, Migrationen und Fixtures, Hash-Stabilität, Import/Export, Backup | 2 |
| P3 Programm-UI | DEA-Tabelle, Doppelkreis und Wortende-Fähnchen, Darstellung je Hilfestufe, „Mehr Hilfe anzeigen“, „Fangzustand ergänzen“, Wortleiste mit Umbruch, Kamera für lange Beete, Wortliste, „Was dein Automat sagt“, „Eigenes Wort testen“ | 6–8 |
| P4 Leveleditor und Welt | Wort-Editor, Alphabet und Hilfestufe, Ergänzen bis Länge n, Moduswahl; Blütensorte im Welteditor, zweite Blütengrafik | 3–4 |
| P5 Inhalte | Kapitel 8 (9 Level) und Kapitel 9 (5 Level), Referenzen, Tipps, Karten „Neu in diesem Level“, Lexikon, Lesbarkeit | 4–5 |
| P6 QA und Doku | E2E, axe, visuelle Baselines, manuelle Tastaturprüfung, Benutzerhandbuch, `progress.md` | 3 |
| **Summe** | | **ca. 24–29** |

Einordnung: ein eigener Meilenstein **M9 „Akzeptoren und Sprachen“** nach der Web-Version 1.0, unabhängig von M8 (Android). Vertikal geschnitten in zwei Ausbaustufen:

1. **M9a (Kapitel 8):** erst P1 und P2 mit einem Level headless, dann Tabelle und Graph in Stufe 1 mit zwei spielbaren Leveln, dann die Stufen 2 bis 4 und der Rest von Kapitel 8. Das Format v2 enthält die Blütensorten schon (5.4).
2. **M9b (Kapitel 9 und Sandbox):** zweite Blütengrafik, Sensor „Blüte?“ in der Oberfläche, Kapitel 9, Akzeptor-Modus in der Sandbox.

### 7.2 Risiken

- **Überforderung:** Abstrakte Mengenbegriffe für Kinder ab 10. Gegenmittel: Brückenlevel, Hilfestufen mit langsamem Abbau, viele kleine Beispiele, „Was dein Automat sagt“, „Mehr Hilfe anzeigen“.
- **Verwechslung der Modi:** „Stopp“ und „Ja-Zustand“, Aktionen und Zeichen. Gegenmittel: getrennte Begriffe (5.8), klar anders aussehende Tabelle, kein Wechsel innerhalb eines Projekts.
- **Stufen als Spezialfälle im Code:** Abfragen wie „wenn Stufe 2 oder 3“ an vielen Stellen würden die Stufen schwer verschiebbar machen. Gegenmittel: Alle Stellen fragen nur `acceptorRules(stage)` nach Einzelregeln, nie die Stufe selbst; ein Lint-Test sucht nach Vergleichen mit Stufenkennungen außerhalb von `acceptorRules`.
- **Stilles Nein versteckt Fehler:** Ein vergessener Fall wird in Stufe 4 still zu „Nein“. Gegenmittel: Stufe 4 erst nach dem Fangzustand; „Mehr Hilfe anzeigen“ macht fehlende Regeln sichtbar; Gegenbeispiele zeigen den Fall.
- **Scope Creep** zu NEA, regulären Ausdrücken, Minimierung und weiteren Blüten-Aktionen. Gegenmittel: Ausschlüsse ausdrücklich in PD/ADR festhalten.
- **Formatbruch nach 1.0:** Schema v2 und Migrationen kosten auch die Mealy-Daten Testaufwand. Gegenmittel: Identitätsmigration, kanonische Standardwerte, Hash-Stabilitätstest, Blütensorten gleich in v2.
- **Falsches Erfolgsgefühl:** „Alle Beispielwörter richtig“ wird als „Sprache erkannt“ gelesen. Gegenmittel: Formulierung nach 4.4, Qualitätstest gegen Schein-Level, „Eigenes Wort testen“.
- **Spezifikationsdrift:** PD-003, PD-005 und PD-006 sprechen heute nur von `STOP`. Ohne Anpassung widersprechen sich die normativen Texte.

### 7.3 Offene Fragen an den Projektinhaber

Beantwortet am 26.11.2026:

| Nr. | Frage | Antwort |
|---|---|---|
| F1 | Platz von Kapitel 8 | Hauptweg nach „Labyrinthe“, mit Knobel-Leveln (Empfehlung angenommen) |
| F2 | Variante 3 (akzeptierende Zustände) statt Ja-/Nein-Stopp? | ja; in Hilfestufe 1 und 2 als Wortende-Regel dargestellt (3.2) |
| F3 | Vollständigkeit erzwingen? | am Anfang ja (Hilfestufe 1 bis 3), später stilles Nein erlaubt (Hilfestufe 4) |
| F4 | Leeres Wort zulassen, Anzeige „leeres Wort“ | ja (Empfehlung angenommen) |
| F5 | Genügt das Alphabet {Blüte, leer}? | zunächst ja; später Sensor „Blüte?“ mit mehr Antworten (2.4) |
| F6 | „akzeptierender Zustand“ mit Kurzform „Ja-Zustand“ | ja (Empfehlung angenommen) |
| F7 | Akzeptor-Modus in der Sandbox | erst in Ausbaustufe 2 (Empfehlung angenommen) |
| F8 | Zeitpunkt | nach 1.0, als M9 (Empfehlung angenommen) |
| F9 | Bis zu 63 Beispielwörter je Level | ja, nur für Akzeptor-Level (Empfehlung angenommen) |
| – | Wortlänge | Grenze von 18 aufweichen; Vorschlag 40 (2.3, F13) |

Neu:

| Nr. | Frage | Empfehlung |
|---|---|---|
| F10 | Zweite Blütensorte: „rosa + weiß“ (die Kirschblüte bleibt) oder „rot + weiß“ (alle Blütenbilder ändern sich)? | rosa + weiß; rot später als dritte Sorte möglich |
| F11 | Dürfen Lernende Hilfen unter die Stufe des Levels ausblenden? | nein, nur dazuschalten |
| F12 | Abschluss in Stufe 1 bis 3 erst, wenn kein Fall offen ist, auch wenn alle Wörter stimmen? | ja |
| F13 | Wortlänge höchstens 40? | ja |
| F14 | Sensor „Blüte?“ zuerst in einem Mealy-Level einführen (L42)? | ja |
| F15 | Reihenfolge der Hilfestufen: erst Vorwärts ausblenden, dann Ja-Zustände, dann stilles Nein? | ja, wie in 3.4 |

---

## 8. Nötige Entscheidungen vor der Umsetzung

1. **Neue PD** (nächste freie Nummer, voraussichtlich PD-012) „Akzeptoren und Sprachen“: Scope, Weltdarstellung und Wortlänge (2.2, 2.3), Blütensorten und Sensor „Blüte?“ (2.4), Urteil (3.3), Hilfestufen und Umstellen (3.4, 3.5), Beispielwörter und Grenzen (4.1), Ausschlüsse (6). Ergänzt PD-003 (Erfolg = richtiges Urteil nach Lesen des Wortes, in Stufe 1 bis 3 ohne offenen Fall), PD-005 (Endprüfung ist kein Schritt, `maxSteps` abgeleitet), PD-006 (kein `STOP` im Akzeptor) und PD-007 (Wortlänge, Wortanzahl, erzeugte Beete außerhalb der Weltgrenze).
2. **Neue ADR** „Akzeptor als eingeschränkter Automat derselben Engine, mit Hilfestufen“. Sie ergänzt ADR-003, ADR-004 (fester Sensor im Akzeptor) und konkretisiert den Erweiterungspunkt aus ADR-015 und `docs/extension-points.md` für Sensoren mit mehr als zwei Werten. Sie beschreibt die Formatversion 2 nach ADR-012 und ADR-021.
3. Erst danach Code, in vertikalen Schritten mit Tests, Conventional Commits und Aktualisierung von `docs/development/progress.md` (AGENTS.md).
