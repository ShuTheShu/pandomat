# Panda Garden – verbindliche Produktentscheidungen

Status: **Verbindlich / Accepted**  
Gültig für: **Version 1 (MVP)**  
Priorität: Bei Widersprüchen mit älteren Konzepten oder Mockups gilt dieses Dokument.

## PD-001 – Toroidale Spielfeldränder

- Die Spielfeldkoordinaten sind ganzzahlig mit Ursprung `(0,0)` oben links. `x` wächst nach rechts, `y` nach unten.
- Bewegungen und richtungsabhängige Sensorabfragen benutzen die gleiche Wrap-Funktion:
  `wrap(x, width) = ((x % width) + width) % width` (analog für `y`).
- Beim Verlassen des rechten Randes erscheint der Panda links; links nach rechts, oben nach unten, unten nach oben.
- Das gilt auch für Felsen- und Bonsai-Erkennung und das Schieben eines Bonsais über eine Kante hinweg.
- Die MVP-Welt ist mindestens **3 × 3 Felder** groß, um uneindeutige Selbstüberlappung beim Schieben zu vermeiden. Größere Größen sind zulässig und valide.
- Ein Bonsai kann nur auf ein unbesetztes, begehbares Zielfeld geschoben werden; eine dort liegende Blüte blockiert ihn nicht. Bonsais können nicht als Kette geschoben werden.
- Der Welteditor und die Spielansicht müssen das Wrap-Verhalten erklären. Eine optisch sichtbare Umrandung darf **keine** physische Wand suggerieren. Ein optionaler Kanten-Indikator ist erlaubt.
- Eine Randüberschreitung erzeugt genau **einen** logischen Simulationsschritt. Animation und Pfadvisualisierung dürfen diese Semantik nicht verändern.
- Die Topologie wird als `"topology": "torus"` in der Weltdatei gespeichert; andere Topologien dürfen im MVP nicht angeboten werden.

## PD-002 – Leveleditor für alle

- Jede Person kann über einen **separaten Modus „Level erstellen“** eigene Level erstellen, bearbeiten, ausprobieren, speichern, duplizieren, importieren und exportieren. Kein Login, keine Lehrkraftrolle, keine Freischaltung nötig.
- Der Leveleditor umfasst Weltgestaltung, Aufgabenbeschreibung, Erfolgskriterien, mehrere Testwelten und eine spielbare Vorschau.
- Im normalen Lernmodus liegt der Fokus auf Aufgaben und Programmierung; Leveleditor-Werkzeuge werden dort nicht eingeblendet.
- Mitgelieferte Level sind schreibgeschützt. „Als eigenes Level kopieren“ erzeugt eine editierbare Kopie mit neuer ID; das Original bleibt unverändert.
- Testwelten sind in Version 1 vollständig sichtbar, einzeln ausführbar und mit denselben Werkzeugen wie die Hauptwelt debuggbar.
- Alle Testwelten verwenden denselben Automaten; pro Testlauf wird mit einer unveränderten Kopie von Levelwelt und Automaten gestartet.
- Im Debugger dürfen Testwelten nicht versehentlich überschrieben werden. Der Leveleditor bearbeitet Definitionsdaten, der Debugger simuliert auf Snapshots.
- Level- und Projektdateien bleiben getrennt. Die Lösung des Lernenden gehört ins Projekt, nicht ins Level.
- Eigene und importierte Level müssen durch dieselbe Schema- und Konsistenzvalidierung laufen wie mitgelieferte Level.

## PD-003 – Referenzlösungen für mitgelieferte Level

- **Jedes** ausgelieferte Level muss einen maschinenlesbaren, zur jeweiligen Levelrevision passenden Referenz-Mealy-Automaten besitzen.
- Der Referenzautomat muss ohne Änderungen sämtliche verpflichtenden Testwelten des Levels erfolgreich bestehen.
- Die CI führt diese Referenzautomaten **headless mit derselben Core Engine** aus wie die Anwendung.
- Erfolg benötigt reguläres Ende im Stop-Zustand **und** sämtliche Erfolgskriterien. Simulationsfehler, Timeouts und Schrittlimitverletzungen gelten als Misserfolg.
- Jedes Level definiert ein endliches, dokumentiertes Schrittlimit; CI-Läufe dürfen nicht hängen bleiben.
- Referenzlösungen dürfen in einem getrennten Fixture-Ordner liegen und müssen nicht in der Lernoberfläche angezeigt oder im ausgelieferten Levelpaket enthalten sein.
- Eine Änderung an Level, Testwelt, Engine oder Erfolgskriterium darf nicht übernommen werden, wenn sie die Referenztests beschädigt.
- Für **eigene** Level ist eine Referenzlösung optional. Der Editor zeigt dann ausdrücklich „Lösbarkeit nicht bestätigt“ an und darf keinen Nachweis behaupten.
- Die Existenz einer Referenzlösung beweist, dass mindestens eine Lösung existiert; sie beweist **nicht**, dass jede mögliche Lösung korrekt oder das Level didaktisch gut ist.

## PD-004 – Lokaler Lernfortschritt

- Der Fortschritt wird **ausschließlich lokal**, bevorzugt in IndexedDB, gespeichert. Keine Anmeldung, kein Cloud-Dienst, keine Telemetrie.
- Ein Fortschrittseintrag ist mindestens an `levelId` **und** `levelRevision` gebunden; eigene Kopien haben eigene Level-IDs.
- Statuswerte: `notStarted`, `inProgress`, `completed`.
- `completed` wird nur nach einem erfolgreichen Lauf über **alle erforderlichen Testwelten** vergeben. Eine manuelle Markierung als abgeschlossen ist im MVP nicht erforderlich.
- Erhalte den letzten Arbeitsstand im Projekt getrennt vom Level-Fortschritt. Ein wiederholter Lauf darf einen bereits bestätigten Abschluss derselben Revision nicht zurücksetzen.
- Bei neuer Levelrevision bleibt der alte Abschluss nachvollziehbar, wird aber nicht stillschweigend auf die neue Revision übertragen. Anzeige etwa: „Neue Version verfügbar – erneut lösen“.
- Bei Neuinstallation, Löschen von App-Daten oder Gerätewechsel ist lokaler Fortschritt ohne Backup nicht garantiert. Die UI muss diese Grenze klar benennen.
- Biete einen bewussten Export/Import als Backup für Projekte, eigene Level **und Fortschritt** an. Beim Import keine stillschweigende Überschreibung bestehender Daten; Konflikte anzeigen und auflösen.
- Fortschrittsdaten sind vom Levelpaket getrennt, damit Lehrkräfte keine Lernergebnisse unbeabsichtigt verteilen.
- Datenformate werden versioniert, validiert und bei Schemaänderungen migriert; Migrationen haben automatisierte Tests.

## PD-005 – Schrittlimits und Endebedingungen

*Entschieden am 25.11.2026 im Rahmen der Konsistenzprüfung; vom Projektinhaber delegiert und freigegeben. Gilt ebenso für PD-006 bis PD-010.*

- Das Schrittlimit wird **pro Testwelt** als Pflichtfeld `maxSteps` (1–100 000) gespeichert. Die Formulierung „Schrittlimit pro Level“ in PD-003 und `requirements.md` ist damit erfüllt: Der Leveleditor schlägt für neue Testwelten 500 vor und bietet „Für alle Testwelten übernehmen“ an. Ein separates Level-Feld gibt es nicht.
- **Ein Schritt = eine ausgeführte Transition**, unabhängig von der Anzahl ihrer Aktionen (auch bei leerer Aktionsliste). Eine Transition in den Stop-Zustand ist ebenfalls ein Schritt; ihre Aktionen werden ausgeführt.
- Ist nach Schritt `n ≤ maxSteps` der Stop-Zustand erreicht, endet der Lauf mit `haltedNormally`. Ist nach `maxSteps` Schritten Stop nicht erreicht, endet er mit `stepLimitExceeded`, **bevor** Schritt `maxSteps + 1` ausgeführt wird.
- Ein fehlgeschlagener Schritt erhöht den Schrittzähler nicht; die Diagnose nennt den versuchten Schritt `n + 1`.
- Sandbox-Läufe ohne Level verwenden ein Standardlimit von 10 000 Schritten, einstellbar von 1 bis 100 000.
- `haltedNormally` muss in **jeder** Testwelt explizit in `successCriteria.all` stehen (Schema-Pflicht); der Leveleditor zeigt es als nicht entfernbares Kriterium. Weitere Kriterien werden auf der Endwelt nach normalem Halt geprüft; ihre Koordinaten müssen innerhalb der Welt liegen.
- Jedes Level hat genau eine Testwelt mit `role: main`; sie ist immer `required: true`. Testwelten werden in der Reihenfolge von `testCases` geprüft und angezeigt.

## PD-006 – Programmvalidierung und Ausführbarkeit

- Diagnosen sind **Fehler** (blockieren Start und Einzelschritt) oder **Warnungen** (Start erlaubt). Der vollständige Katalog steht in [`diagnostics-and-run-status.md`](diagnostics-and-run-status.md). Graph und Tabelle zeigen dieselben Diagnosen an denselben Elementen.
- Überlappende Transitionen sind **ausschließlich ein Validierungsfehler** (`OVERLAPPING_TRANSITIONS`); ein Programm mit Überlappung ist nicht startbar. `AMBIGUOUS_TRANSITION` bleibt nur als defensiver Laufzeitcode der Engine-API für unvalidierte Eingaben bestehen und darf in der App nicht erreichbar sein (Test).
- Fehlende Transitionen sind erlaubt; nicht abgedeckte Sensorkombinationen erscheinen als Warnung `INCOMPLETE_COVERAGE`. Tritt eine solche Kombination zur Laufzeit ein, endet der Lauf mit `error` / `NO_MATCHING_TRANSITION`.
- Jede Transition nennt **jeden** ausgewählten Sensor ihres Quellzustands genau einmal (`true`, `false` oder `any`) und keine anderen Sensoren.
- Wird einem Zustand ein Sensor hinzugefügt, erhalten alle bestehenden Transitionen dieses Zustands dafür `any` – die Semantik bleibt unverändert. Wird ein Sensor entfernt, entfällt seine Bedingung; dadurch entstehende Überlappungen werden als Fehler angezeigt, nicht automatisch aufgelöst. Beides ist per Undo rückgängig zu machen.
- Der Stop-Zustand hat die **reservierte ID `STOP`**, steht nicht in `states[]`, hat keine ausgehenden Transitionen und wird über einen i18n-Key als „Stopp“ angezeigt. Ein Automat hat mindestens einen normalen Zustand; der Startzustand ist ein normaler Zustand.
- Transitionen haben **keine Priorität**. Ihre Reihenfolge in Datei und Tabelle ist reine Darstellung.
- Wird das Programm während eines Laufs geändert, wird der Lauf angehalten und als **veraltet** markiert. Er kann nicht fortgesetzt werden; seine Historie bleibt bis zum Reset ansehbar. Testergebnisse werden ungültig (siehe `level-and-project-model.md` §3).

## PD-007 – Mengen- und Importgrenzen

Die Grenzen gelten für Editor, Import und Engine-API gleichermaßen; Überschreitungen ergeben die Diagnose `LIMIT_EXCEEDED` mit der betroffenen Größe.

| Größe | Grenze v1 |
|---|---|
| Weltbreite und -höhe | 3–20 Felder (Leistungs- und Grafiktests decken 20×20 ab; größere Welten erfordern eine neue PD) |
| Dekorationselemente je Welt | ≤ 400 |
| Normale Zustände je Automat | 1–50 |
| Transitionen je Zustand | ≤ 32 |
| Aktionen je Transition | 0–1 ausführbar (PD-011); Dateiformat bis 20 |
| Zustandsname | 1–40 Zeichen; doppelte Namen sind eine Warnung |
| Testwelten je Level | 1–10 (Akzeptor-Level: keine) |
| Beispielwörter je Akzeptor-Level | 1–63, je Wort 0–40 Zeichen (PD-012) |
| Level je Paket | 1–100 |
| Hinweise je Level | 0–10, je ≤ 500 Zeichen |
| Leveltitel / Beschreibung | 1–80 / ≤ 2000 Zeichen; Tags ≤ 10 zu je ≤ 30 Zeichen |
| IDs (Level, Testwelt, Zustand, Transition, Projekt, Paket) | `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`; `STOP` ist als Zustands-ID reserviert |
| `maxSteps` | 1–100 000 |
| Importdatei | ≤ 5 MiB (Welt, Level, Projekt, Paket); ≤ 50 MiB (Backup) |
| JSON-Verschachtelungstiefe | ≤ 32 |
| Backup-Inhalt | ≤ 1000 Projekte, ≤ 1000 eigene Level, ≤ 10 000 Fortschrittseinträge |
| Undo-Historie | 100 Einträge je geöffnetem Dokument |
| Debugger-Historie | vollständig bis `maxSteps`, exakt rückwärts bis Schritt 0 (ADR-028) |

Die Dateigröße wird **vor** `JSON.parse` geprüft, Tiefe und Anzahlen vor jeder weiteren Verarbeitung.

## PD-008 – Eingebaute Level und Lernpfad

- v1 liefert einen geordneten Lernpfad aus mindestens sechs Leveln. Ausgeliefert werden die Level aus `src/content/levels/builtin-levels.json` (seit M6.5: 32 Level in 7 Kapiteln mit Knobel-Abzweigungen, ADR-035; seit 26.11.2026: 49 Level in 9 Kapiteln mit drei Anleitungs-Leveln, PD-012, PD-013; Reihenfolge und Kapitel in `src/content/learn-path.json`); sie bestehen die echte Core Engine mit ihren Referenzautomaten aus `fixtures/levels/seed-reference-automata.json` (CI-Test `tests/golden/reference-levels.test.ts`).
- Über den Lernpfad hinweg gilt, jeweils nachgewiesen durch die Referenzautomaten:
  - mindestens **zwei** Level benötigen einen Referenzautomaten mit **≥ 2 normalen Zuständen**,
  - jede der fünf Aktionen und jeder der sechs Sensoren kommt in mindestens einem Mealy-Referenzautomaten vor; Akzeptor-Level zählen dafür nicht,
  - mindestens ein Referenzlauf überquert einen Torus-Rand.
- Alle eingebauten Level sind sofort zugänglich; die Reihenfolge ist eine Empfehlung, keine Freischaltung.
- Eingebaute Level-IDs sind sprechende Slugs (`L01-…`); eigene Level erhalten `custom-<UUID v4>`. Ob ein Level eingebaut und damit schreibgeschützt ist, ergibt sich ausschließlich aus seiner Herkunft im App-Bundle, **nie** aus einem Feld der Datei. Ein Import mit der ID eines eingebauten Levels wird als Kopie mit neuer ID angeboten.

## PD-009 – Einstieg und Hilfen

- Beim ersten Start bietet die App einen kurzen, jederzeit überspringbaren geführten Einstieg an: (1) **Direktsteuerung** – Aktionsschaltflächen wirken einzeln auf eine Übungskopie der Welt, ohne Programm; (2) erste Regel in der Übergangstabelle; (3) Ausführen und Einzelschritt. Seit M6.5 (Entscheidung des Projektinhabers vom 26.11.2026, ADR-035) übernehmen die Direkt-Level von Kapitel 1 (Schwierigkeit 0) Schritt 1; der geführte Einstieg mit den Schritten 2 und 3 läuft im ersten Programm-Level, und der Sensor folgt mit „Neu in diesem Level“ im ersten Level mit Sensor. Der Einstieg ist über „Hilfe“ erneut startbar; „bereits gesehen“ wird lokal gespeichert.
- **Seit ADR-043** (Rückmeldung des Projektinhabers vom 26.11.2026: „Ich denke nicht, dass wir beides brauchen“) ist der geführte Einstieg die Hilfe „Was muss ich jetzt tun?“ (PD-013). Im ersten Programm-Level öffnet sie sich von selbst und erklärt kurz, wie sie funktioniert. Eine eigene Einführungskarte gibt es nicht mehr. Der Einstieg endet, wenn man die Hilfe schließt oder das Level schafft.
- Die Direktsteuerung bleibt in der Sandbox als „Panda direkt steuern“ verfügbar. Sie nutzt dieselbe Core-Funktion wie Transitionen, arbeitet auf dem Simulations-Snapshot und verändert nie die bearbeitete Welt; Reset stellt den Ausgangszustand her.
- Levelhinweise werden nacheinander aufgedeckt. Das Aufdecken wird nicht bewertet und beeinflusst `completed` nicht.
- Keine Punkte, Sterne, Zeitmessung oder Ranglisten.

## PD-010 – Barrierefreiheit und Plattformziele

- **Ziel: WCAG 2.2 Stufe AA** für alle Bedienabläufe. Der Grapheneditor darf für Feinmanipulation Zeigereingaben voraussetzen, weil die Übergangstabelle dieselben Funktionen vollständig per Tastatur und Screenreader bietet. Die Weltansicht erhält eine textuelle Alternative (Objektliste mit Koordinaten und Pandastatus).
- Mindestgröße für Touch-Ziele: 44 × 44 CSS-Pixel. `prefers-reduced-motion` wird befolgt und ist zusätzlich in den Einstellungen schaltbar.
- Automatisierte Prüfung mit axe-core in Playwright für jede Hauptansicht: keine Verstöße der Stufen `serious` oder `critical`. Ergänzend eine dokumentierte manuelle Prüfung (nur Tastatur; NVDA oder vergleichbar im Browser; TalkBack-Smoke im Emulator).
- **Browser:** jeweils aktuelle und vorherige Hauptversion von Chrome, Edge, Firefox und Safari (macOS/iPadOS) zum Releasezeitpunkt; Playwright-Projekte Chromium, Firefox und WebKit.
- **Android:** `minSdk` entspricht der Vorgabe der gewählten Capacitor-Version und wird nicht abgesenkt. Emulatortests mindestens auf dem neuesten stabilen API-Level sowie, falls als Systemimage verfügbar, auf `minSdk`; je ein Telefon- (≈ 360 × 800 dp) und Tablet-Profil (≈ 800 × 1280 dp).
- **E2E-Viewports:** 360 × 800 (Telefon), 768 × 1024 (Tablet hoch), 1024 × 768 (Tablet quer), 1440 × 900 (Desktop).

## PD-011 – Höchstens eine Aktion pro Regel

*Entschieden am 26.11.2026 vom Projektinhaber („an jeder Kante nur genau eine Aktion“); Umsetzung in ADR-037.*

- Eine Transition hat **höchstens eine Aktion**; „keine Aktion“ ist erlaubt. Mehrere Aktionen nacheinander werden als Kette von Zuständen programmiert.
- Das Dateiformat bleibt (`actions` als Liste, bis 20 Einträge, Schemaversion unverändert), damit ältere Dateien importierbar bleiben. Mehr als eine Aktion ist der Validierungsfehler `MULTIPLE_ACTIONS`; das Programm startet nicht.
- Der Editor bietet für solche Regeln „In Einzelschritte aufteilen“ an (Hilfszustände ohne Sensoren, rückgängig zu machen). Eine stille Umstrukturierung beim Import findet nicht statt.
- PD-005 gilt unverändert: Ein Schritt ist eine ausgeführte Transition, auch ohne Aktion.

## PD-012 – Akzeptoren, Wörter und Sprachen

*Entschieden am 26.11.2026 vom Projektinhaber (Konzept `docs/concepts/akzeptoren-und-sprachen.md` mit seinen Ergänzungen, „Das sieht alles gut aus. Bitte setze das entsprechend um.“); Umsetzung in ADR-040.*

- Neben dem Mealy-Automaten gibt es den **Akzeptor** (DEA, `kind: "acceptor"`). Er liest ein **Wort** in einem erzeugten **Beet** (Zeile mit Wortende-Feld und Felsen) und sagt am Ende **Ja** oder **Nein**. Er ist ein eingeschränkter Automat derselben Engine: jeder Zustand liest genau den Sensor „Blüte?“, jede Regel hat genau die Aktion `move`, `STOP` ist nicht erlaubt.
- Ein Akzeptor-Level (`mode: "acceptor"`) beschreibt eine **Sprache** durch bis zu 63 **Beispielwörter** mit erwartetem Urteil; es hat keine Testwelten. Erfolg = jedes Wort richtig beurteilt. „Alle Beispielwörter richtig beurteilt“ beweist die Sprache nicht.
- **Vier Hilfestufen** bauen das Gerüst ab (`acceptor.stage`): 1 Alles sichtbar (Vorwärts an jeder Kante, Wortende-Regel je Zustand), 2 Lesen heißt vorwärts, 3 Ja-Zustände (ohne Markierung gilt Nein), 4 Klassischer DEA (stilles Nein bei fehlender Regel). In Stufe 1–3 ist ein Level erst ohne offenen Fall abgeschlossen. Lernende können Hilfen dazuschalten („Mehr Hilfe anzeigen“), nie unter die Stufe des Levels.
- **Blütensorten:** Die Kirschblüte ist die Standardsorte „rosa“, neu ist die „weiße“ Blüte. Der Sensor „Blüte?“ (`blossomKind`) antwortet „keine“, „rosa“ oder „weiß“; `placeBlossom` pflanzt rosa. Er erscheint in der Sensorauswahl nur, wo weiße Blüten im Spiel sind.
- **Grenzen:** Wörter bis 40 Zeichen (Beete sind erzeugt und nicht an die Weltgröße 20 gebunden), bis 63 Beispielwörter je Level.
- **Format:** Die Felder kommen **optional in Schemaversion 1** hinzu. Abweichend von der Empfehlung im Konzept (Schemaversion 2) gilt der Präzedenzfall von ADR-035: Version 1.0 ist noch nicht veröffentlicht, es gibt nur den lokalen Release-Kandidaten. Vorhandene Dateien und Hashes bleiben unverändert gültig.
- Ausgeschlossen bleiben NEA, reguläre Ausdrücke, Minimierung und Kellerautomaten (Konzept §6).

## PD-013 – Schritt-für-Schritt-Anleitungen

*Entschieden am 26.11.2026 vom Projektinhaber („Die ersten Aufgaben mit Zuständen sind für Kinder immer noch schwierig … Schritt für Schritt Anleitung … Danach dann eine ähnliche Aufgabe zum selber lösen. Ein Button ‚Was muss ich jetzt tun?‘ …“); Umsetzung in ADR-041.*

- Drei **Anleitungs-Level** führen Klick für Klick durch ein Programm: zwei Zustände nacheinander, ein Sensor mit Schleife, ein Zustandswechsel. Direkt danach folgt jeweils eine ähnliche Aufgabe zum selbst Lösen.
- Die ersten Programm-Level bieten **„Was muss ich jetzt tun?“**: Der Knopf zeigt nur den nächsten Schritt.
- Ein Schritt nennt die Handlung in Worten und markiert das Bedienelement mit Rahmen und „Hier!“ (seit PD-016: mit dem Text des Schritts statt „Hier!“). Er gilt als erledigt, sobald das Programm (oder der Lauf) ihn zeigt. Die Anleitung bewertet nichts und beeinflusst `completed` nicht (PD-009).
- **Testen und Debuggen** (ADR-043, Rückmeldung vom 26.11.2026): Beim Testschritt folgt die Hilfe dem Lauf: zuschauen, „Fortsetzen“, nach einem Fehlschlag „… debuggen“ und „Einzelschritt“, zuletzt „Alle Welten testen“.
- **Level neu beginnen** (ADR-043, Wunsch vom 26.11.2026): Jedes Level lässt sich nach Rückfrage zurücksetzen – Programm, Ergebnisse, aufgedeckte Tipps, Hilfe und Fortschritt dieses Levels. Alles andere bleibt.

## PD-014 – Lokale Profile und Zurücksetzen des Lernpfads

*Entschieden am 26.11.2026 vom Projektinhaber („Ich würde gerne den Lernpfad zurücksetzen können. Am gleichen PC sollten mehrere Profile gespeichert werden können.“); Umsetzung in ADR-042.*

- **Profile:** An einem Gerät können bis zu 20 Profile angelegt werden. Jedes Profil hat seinen eigenen Lernfortschritt, eigene Programme und Projekte, eigene Level, eigene Versionen sowie eigene Lern-Einstellungen („Einführung gesehen“, „Mehr Hilfe anzeigen“). „Bewegung reduzieren“ gilt für das ganze Gerät.
- Profile sind **keine Konten**: kein Passwort, keine Rollen, keine Synchronisierung. Jede Person am Gerät kann jedes Profil öffnen; die Einstellungen sagen das. Das ändert das Nicht-Ziel „kein Mehrbenutzerkonto“ nicht.
- Das erste Profil („Mein Profil“) enthält die bisherigen Daten und lässt sich umbenennen, aber nicht löschen. Andere Profile lassen sich löschen, außer dem aktiven; vorher wird nachgefragt.
- Ein Backup sichert und ein Import füllt immer das **aktive** Profil.
- **Lernpfad zurücksetzen** (im aktiven Profil, nach Rückfrage): Gelöscht werden der Fortschritt aller Level und die Programme in den Leveln; die Einführung erscheint wieder. Sandbox-Projekte, eigene Level, Referenzlösungen und andere Profile bleiben.

## PD-015 – Rückmeldungen aus dem Test mit einem Kind

*Entschieden am 26.11.2026 vom Projektinhaber (Notizen aus einem Test: Sensoren, Hilfe, nächstes Level, Vorführung, Text in der Tabelle, Zustände anlegen, Touch); Umsetzung in ADR-045.*

- **Sensoren nach und nach:** Die ersten Programm-Level bieten keinen Sensor an. Jeder Sensor erscheint ab dem Level des Lernpfads, das ihn unter „Neu in diesem Level“ einführt. Eigene Level und die Sandbox bieten alle Sensoren an.
- **„Was muss ich jetzt tun?“** ist nur in den ersten beiden Programm-Leveln groß und erklärt, danach ein kleiner Knopf.
- **Abschluss:** Wird ein Level des Lernpfads geschafft, erscheint der Dialog „Super, geschafft!“ mit „Weiter mit ‹nächstes Level›“.
- **Vorführung:** Wo ein Level neue Begriffe mit einer Anleitung einführt, kann man erst zuschauen, wie das Programm Schritt für Schritt entsteht und getestet wird, und danach selbst üben. Die Vorführung verändert weder das eigene Programm noch den Fortschritt.
- **Tabelle:** wenig erklärender Text. „Zustand hinzufügen“ steht unter den Zuständen, der Folgezustand bietet „+ Neuer Zustand“.
- **Touch:** Ein Finger auf Welt oder Diagramm scrollt die Seite; zwei Finger verschieben und zoomen.

## PD-016 – Einführungsseiten vor neuen Funktionen

*Entschieden am 26.11.2026 vom Projektinhaber („Das ist ein Lernprogramm und kein Spiel, ein bisschen Theorie tut nicht weh.“); Umsetzung in ADR-046.*

- **Eigene Seite:** Neue Begriffe und neue Bedienelemente werden vor dem Rätsel auf einer eigenen Seite mit eigenem Layout eingeführt, nicht im Rätsel selbst. Beim ersten Besuch eines neuen Levels erscheint sie zuerst; danach ist sie über die Aufgabe erreichbar.
- **Auch Bedienung:** Eingeführt werden auch Bedienelemente, etwa „Zustände umbenennen“ und die Graph-Ansicht.
- **Ausprobieren:** Beispiele auf der Seite lassen sich ausprobieren und verändern das eigene Programm nicht.
- **Vorführung bleibt:** Die Vorführung (PD-015) bleibt zusätzlich bestehen.
- **Schritt am Element:** In Vorführung, Anleitung und „Was muss ich jetzt tun?“ steht am markierten Element, was zu tun ist, nicht nur „Hier!“.

## PD-017 – Eine Hilfe im Level

*Entschieden am 26.11.2026 vom Projektinhaber (zwei Tipp-Systeme waren für Lernende nicht unterscheidbar); Umsetzung in ADR-047.*

- **Ein Knopf „Hilfe“** ersetzt „Tipp anzeigen“ und „Was muss ich jetzt tun?“. Er fragt, wobei man Hilfe braucht:
  - „Was muss ich nochmal tun?“: die Aufgabe in anderen Worten, eigener Text je Level
  - „Gib mir einen Tipp“: die gestuften Tipps
  - „Ich komme gar nicht weiter“: der nächste Schritt der Anleitung, ohne Anleitung der konkreteste Tipp
  - nach einem fehlgeschlagenen Test „Warum klappt es nicht?“
  - bei einem Fehler „Erkläre den Fehler“
- **Einführung:** Sie endet mit drei Wegen: Vorführung, Schritt für Schritt mit Anleitung, gleich selbst probieren, soweit das Level eine Anleitung hat. Dazu der Hinweis, dass im Level jederzeit die Hilfe bereitsteht. Text ohne Nutzen für Lernende, etwa „Danach kommt das Level …“, entfällt.

## PD-018 – Einführungen auf der Karte, Lernbuch, allein versuchen

*Entschieden am 26.11.2026 vom Projektinhaber; Umsetzung in ADR-048.*

- **Allein versuchen:** Wer ein Level mit viel Hilfe geschafft hat, wird ermuntert, es noch einmal allein zu versuchen. Viel Hilfe heißt: Vorführung, „Schritt für Schritt“ oder „Ich komme gar nicht weiter“ mehr als einmal; alle Tipps zählen wie einmal. Das Level bleibt dabei geschafft.
- **„Wie baue ich ein Programm?“:** Die Hilfe zum Bauen eines Programms ist in Leveln eine Frage in „Hilfe“.
- **Rundgang:** „Einführung starten“ heißt „Rundgang: So funktioniert die Hilfe“.
- **Pfadkarte:** Einführungen sind eigene Stationen mit Buch-Symbol vor ihrem Level. Man kann sie direkt anspringen oder über die Level-Station überspringen.
- **Lernbuch:** Ein eigener Menüpunkt zeigt alle Einführungen wie ein Buch. Jede Einführung zeigt unten ihre Aufgaben mit Status.
- **Golden:** Sind alle Pflicht-Aufgaben einer Einführung geschafft, wird sie golden. Knobel-Aufgaben erscheinen, zählen aber nicht.

## PD-019 – Ausführliche Einführungen, Aktionen nach und nach

*Entschieden am 26.11.2026 vom Projektinhaber; Umsetzung in ADR-049.*

- **Nicht zu viel voraussetzen:** Die erste Einführung erklärt den Panda, den Garten und seine Dinge sowie die Knöpfe, die man am Anfang braucht. Jede weitere Aktion wird erklärt, wenn sie dazukommt.
- **Motivieren:** Jede Einführung hat eine motivierende Einleitung und erklärt mehr als Begriffe.
- **Beispiele von Anfang an:** Schon die ersten Einführungen haben kleine Beispiele. In Mini-Welten steuert man den Panda selbst.
- **Nur, was schon da ist:** Wie die Sensoren kommen auch die Aktionen nach und nach. In der ersten Mission gibt es nur „Vorwärts“ und „Blüte aufheben“.

## Nicht-Ziele für Version 1

Keine Cloud-Synchronisierung, kein Mehrbenutzerkonto (lokale Profile ohne Anmeldung nach PD-014 sind keine Konten), keine Rollenverwaltung, keine versteckten Prüfungstests, keine automatische Lösbarkeitssuche für eigene Level, keine begrenzten Spielfeldränder.

## Abnahme

Details und konkrete Fälle: [`../testing/acceptance-matrix.md`](../testing/acceptance-matrix.md) und `fixtures/golden/`. Architekturbegründungen: ADR-005 und ADR-016 bis ADR-018 für PD-001 bis PD-004; ADR-019 bis ADR-028 für die technische Umsetzung von PD-005 bis PD-010.
