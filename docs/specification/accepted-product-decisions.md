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

## Nicht-Ziele für Version 1

Keine Cloud-Synchronisierung, kein Mehrbenutzerkonto, keine Rollenverwaltung, keine versteckten Prüfungstests, keine automatische Lösbarkeitssuche für eigene Level, keine begrenzten Spielfeldränder.

## Abnahme

Details und konkrete Fälle: [`../testing/acceptance-matrix.md`](../testing/acceptance-matrix.md). Architekturbegründungen: ADR-005 und ADR-016 bis ADR-018.
