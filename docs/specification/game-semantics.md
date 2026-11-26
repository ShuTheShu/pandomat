# Normative Semantik der Panda-Garden-Engine (v1)

**Verbindliches Fachmodell.** Dieses Dokument definiert Logik unabhängig von UI, Grafik, Framework, Geschwindigkeit und Plattform. Ziel: eindeutige Implementierbarkeit und reproduzierbare Tests.

## 1. Koordinaten und Topologie

`width >= 3`, `height >= 3`; `(0,0)` oben links; `x` nach rechts, `y` nach unten; Richtungen `north (0,-1)`, `east (1,0)`, `south (0,1)`, `west (-1,0)`; Rotationen im Uhrzeigersinn nach `turnRight`.

`wrap(n,m) = ((n % m) + m) % m`, jedes Ergebnis im gültigen Raster. Bewegung, Richtungssensoren und die beiden Zielprüfungen beim Bonsai-Schieben benutzen dieselbe Wrap-Operation. Ein Randübertritt zählt **als ein Schritt**.

## 2. Weltzustand

Jeder Weltzustand besitzt Panda-Position/-Richtung, Menge von Felsen, Menge von Bonsai-Koordinaten, Menge von Blüten-Koordinaten (jede Blüte mit einer **Sorte**: `pink` = Standard-Kirschblüte, im Format weggelassen, oder `white`, PD-012) und dekorative Metadaten getrennt davon. Es gibt **genau einen Panda**, keine doppelten Felsen/Bonsais/Blüten pro Koordinate. Ein Felsen schließt Panda, Bonsai und Blüte auf demselben Feld aus. Panda und Bonsai dürfen nie dasselbe Feld belegen. Eine Blüte darf mit Panda **oder** Bonsai dasselbe Feld belegen (nicht mit Felsen). Dekorationen verändern niemals Kollisionslogik.

## 3. Sensoren

- `rockFront`: Felsen auf dem unmittelbaren Nachbarfeld in Blickrichtung.
- `rockLeft`: Felsen auf dem unmittelbaren Nachbarfeld links relativ zur Blickrichtung.
- `rockRight`: Felsen auf dem unmittelbaren Nachbarfeld rechts relativ zur Blickrichtung.
- `bonsaiFront`: Bonsai auf dem unmittelbaren Nachbarfeld in Blickrichtung.
- `onBlossom`: eine Blüte (jeder Sorte) unter dem Panda auf seiner aktuellen Koordinate.
- `blossomKind` („Blüte?“, PD-012): die Sorte der Blüte unter dem Panda: `none`, `pink` oder `white`. Er ist der einzige Sensor mit drei Antworten; Bedingungen sind ein Wert oder `any`, und Abdeckungen rechnen mit dem Produkt der Wertebereiche.

Die fünf anderen Sensoren antworten mit ja/nein.

Ein Bonsai gilt für `rockFront` **nicht** als Felsen. Die Belegung einer Blüte unter einem Bonsai wird nicht durch einen zusätzlichen Sensor erfassbar, bevor der Bonsai verschoben wurde. Alle Sensoren betrachten denselben Snapshot **vor** Aktionen. Kein Sensor liefert Zahlen oder Inventarinhalte.

## 4. Aktionen

`turnLeft` / `turnRight`: lediglich Richtungsänderung um 90°; keine Positionsänderung.

`move`:
1. Bestimme das Nachbarfeld in Blickrichtung mit Wrap.
2. Ist dort Felsen → Fehler `BLOCKED_BY_ROCK`.
3. Ist dort Bonsai → ermittle dahinter das nächste Feld mit Wrap; ist dort Felsen, Bonsai oder Panda → Fehler `CANNOT_PUSH_BONSAI`; andernfalls verschiebe Bonsai auf dieses Feld, anschließend Panda auf das ursprüngliche Bonsai-Feld.
4. Sonst gehe genau einen Schritt auf das Nachbarfeld.
5. Blüten liegen als unabhängige Ebene auf ihren Koordinaten und werden durch Bewegung/Schieben weder aufgenommen noch verschoben noch zerstört.

`pickBlossom`: Existiert Blüte auf Panda-Koordinate, entferne genau sie. Sonst Fehler `NO_BLOSSOM_HERE`. Kein Inventar wird angelegt oder erhöht.

`placeBlossom`: Existiert noch keine Blüte auf Panda-Koordinate, lege genau eine Blüte der Standardsorte `pink` ab. `pickBlossom` hebt jede Sorte auf; es gibt kein Inventar, das sich eine Sorte merkt. Sonst Fehler `BLOSSOM_ALREADY_PRESENT`. Die Aktion benötigt **keinen Vorrat**; beliebig viele verschiedene Felder können mit Blüten belegt werden.

**Besonderer Fall:** Eine Blüte darf unter Bonsai liegen; beim Bonsai-Schieben bleibt sie unverändert liegen. Der Panda kann sie nach Freilegen später aufsammeln. Das Item ist visuell immer in unveränderter Größe vorhanden.

## 5. Automaten

Ein Mealy-Automat besitzt eindeutige Zustand-IDs, genau einen Startzustand, genau einen eingebauten terminalen Stop-Zustand mit der reservierten ID `STOP` (PD-006), für jeden normalen Zustand eine **Teilmenge** der fünf Sensoren und Transitionen mit Bedingungsvektor, **höchstens einer** Aktion (PD-011; das Format speichert sie als Liste) und Folgezustand. Sensorbedingungen sind für die **ausgewählten** Sensoren `true|false|any`; jede Transition nennt jeden ausgewählten Sensor ihres Quellzustands genau einmal.

Nicht ausgewählte Sensoren dürfen auf Transitionen nicht entscheidungswirksam sein. Die gewählten Sensoren sind **pro Zustand** konfigurierbar. 0 ausgewählte Sensoren → maximal eine widerspruchsfreie bedingungslose Regel, 5 → maximal 32 vollständig spezifische Kombinationen. Regeln mit `any` können mehrere Kombinationen repräsentieren, dürfen aber nicht mit anderen anwendbaren Regeln überlappen.

Überschneidungstest zweier Regeln desselben Zustands: Wenn für jeden aktivierten Sensor beide Werte gleich sind **oder** mindestens eine Regel `any` enthält, sind die Regeln überlappend. Dies ist ein **Fehler in der Programmdefinition**.

Unerreichbare Zustände sind eine **Warnung**, keine automatische Umstrukturierung.

### 5a. Akzeptoren (PD-012, ADR-040)

Ein Akzeptor (`kind: "acceptor"`) ist ein eingeschränkter Automat derselben Engine: jeder normale Zustand wählt genau `blossomKind`, jede Transition hat genau die Aktion `move`, `STOP` ist kein Ziel. Zustände haben `accepting` (`true` = Ja-Zustand, `false`, oder fehlt = noch offen). Er läuft auf einem **Beet** `wordWorld(word)`: Wort in Zeile 1 ab `x = 0`, Panda bei `(0,1)` mit Blick nach Osten, Wortende-Feld bei `x = n`, Felsen bei `x = n + 1`, Breite `max(3, n + 2)`, Höhe 3; Beete sind erzeugt und nicht an die Weltgröße 20 gebunden (höchstens 40 Zeichen).

Ablauf, abhängig von der Hilfestufe (`acceptorRules(stage)`):

1. **Vor und nach jedem Schritt** (kein eigener Schritt): Steht der Panda vor dem Felsen (`rockFront`), ist das Wort zu Ende. `accepting: true` → `haltedNormally`, Urteil `accept`; `false` → Urteil `reject`; fehlt → in Hilfestufe 1–2 Laufzeitfehler `UNDECIDED_AT_END_OF_WORD`, ab Stufe 3 Urteil `reject`.
2. Sonst ein gewöhnlicher atomarer Schritt nach §6. Passt keine Transition: in Hilfestufe 1–3 `NO_MATCHING_TRANSITION`, in Stufe 4 `haltedNormally` mit Urteil `reject` und Grund `noRule` (stilles Nein).

Ein Wort der Länge `n` braucht höchstens `n` Schritte; jeder Lauf endet sicher.

## 6. Atomare Ausführung eines Übergangs

1. Prüfe, ob Status `running` bzw. ein Schritt explizit angefordert wurde und aktueller Zustand normal ist.
2. Lese alle ausgewählten Sensoren einmal aus dem Welt-Snapshot.
3. Ermittle genau eine passende Transition. Keine → Laufzeitfehler `NO_MATCHING_TRANSITION`. Mehr als eine ist bereits vor dem Start ein Validierungsfehler `OVERLAPPING_TRANSITIONS` (PD-006); ein solches Programm wird nicht gestartet. `AMBIGUOUS_TRANSITION` existiert nur als defensiver Code der Engine-API für unvalidierte Eingaben.
4. Erzeuge **eine Arbeitskopie** der Welt. Wende die Aktion der Transition (höchstens eine, PD-011; die Engine-API akzeptiert für unvalidierte Eingaben eine geordnete Liste) auf der Arbeitskopie an. Aktionen können den Weltzustand ändern; Sensoren werden **innerhalb desselben Übergangs nicht erneut** gemessen.
5. Schlägt eine Aktion fehl, verwirf die Arbeitskopie **vollständig**; aktueller Zustand/Welt bleiben wie vor dem Schritt, Laufstatus `error`, Fehler bezieht sich auf Aktion/Transition und Schrittindex.
6. Gelingt alles, setze Folgezustand; erfasse vollständigen Snapshot (inkl. Schrittzähler, relevante Engine-Statusdaten). Eine Transition zählt als **ein** logischer Schritt, auch mit mehreren Aktionen.
7. Wird Stop erreicht, Status `haltedNormally` und keine weitere Aktion; wenn unter Schrittlimit, kann der Levelchecker Erfolgskriterien prüfen.

Ein `paused`-Lauf kann fortgesetzt werden; `stoppedByUser` ist nicht gleich `haltedNormally` und erfüllt kein `haltedNormally`-Kriterium. Ist nach `maxSteps` Schritten Stop nicht erreicht, endet der Lauf vor dem nächsten Schritt mit `stepLimitExceeded`, niemals Erfolg; Stop genau im Schritt `maxSteps` ist ein normales Ende (PD-005). Ein Reset nimmt den definierten initialen Snapshot, nicht die zuletzt editierte Welt. Vollständiges Statusmodell und alle Codes: [`diagnostics-and-run-status.md`](diagnostics-and-run-status.md).

## 7. Verlauf und Determinismus

Jeder Snapshot umfasst mindestens Welt, Zustand-ID, Schrittindex, Ausführungsstatus und die zugeordneten Übergangs-/Sensormetadaten. Rückwärtsschritt stellt den vorherigen Snapshot **exakt** wieder her und verwirft danach gegebenenfalls den zukünftigen Pfad, sobald ein neuer Schritt ausgeführt wird. Eine zufallsabhängige Weltmechanik existiert in v1 nicht. Engine darf auch ohne Canvas oder Animation getestet werden.

## 8. Welteditorvalidierung

Der Editor muss ungültige Überlagerungen verhindern: Panda/Felsen; Panda/Bonsai; Felsen/Blüte; Felsen/Bonsai. Zulässig: Panda/Blüte, Bonsai/Blüte. Änderungen an Größe, Topologie oder Position müssen validiert und optional mit Vorschau auf die betroffenen Objekte bestätigt werden.

## 9. Golden-Testanforderungen

`fixtures/golden/engine-cases.json` liefert Fälle für Ränder, alle Richtungen, Sensoren, Pflanzkübel/Bonsai-Kollision, Blüte darunter, Fehler-Rollback und mehrere Aktionen. `fixtures/golden/automaton-cases.json` liefert Fälle für Automatenvalidierung (Überlappung, Abdeckung, Erreichbarkeit, 0/1/5 Sensoren) und komplette Läufe (Halt, fehlende Transition, Schrittlimit, Rollback, Torus). Diese Daten sind **Akzeptanz-Fixtures**, kein bereits ausgeführter Test in der zu entwickelnden TypeScript-Engine.
