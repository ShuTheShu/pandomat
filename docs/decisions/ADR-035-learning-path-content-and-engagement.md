# ADR-035: Lernpfad, Inhalte und Spielgefühl (M6.5)

**Status:** Accepted (26.11.2026; Vorgaben des Projektinhabers vom 26.11.2026, Umsetzungsdetails vom Coding-Agenten; ergänzt PD-008 und PD-009, ADR-031 und ADR-034)  
**Gültig für:** Panda Garden v1

## Kontext
Die App richtet sich an Kinder ab 10 Jahren. Der Projektinhaber hat für einen eigenen Meilenstein M6.5 festgelegt:

- Kinder sollen den Lernpfad **allein** schaffen können, deshalb mehr Tipps.
- Der Lernpfad wird **als Pfad** dargestellt. Level lassen sich später hinzufügen oder entfernen, ohne Grafiken aufwendig zu ändern.
- **Optionale, schwerere Level** mit den gelernten Techniken zweigen vom Hauptweg ab.
- Insgesamt etwa **25 Level oder mehr**, darunter mehr Level ab Schwierigkeit 3, aber auch leichte.
- Einige Level mit **Schwierigkeit 0**: kein Automat, nur Direktsteuerung. Spätere Level brauchen die Direktsteuerung nicht mehr.
- **Fachwörter bleiben** und werden erklärt.
- **Keine Belohnungen** (PD-009 bleibt: keine Punkte, Sterne, Zeitmessung, Ranglisten), **noch keine Geräusche**.
- Ebenfalls gewünscht: kindgerechte Rückmeldungen, Pfotenspur, eine Zeile Geschichte je Level und eine deutlichere Feier beim Abschluss.

Alle weiteren Details hat der Projektinhaber dem Coding-Agenten überlassen („triff sinnvolle Entscheidungen“).

## Entscheidung

### Lernpfad als Daten
- `src/content/learn-path.json` ordnet die eingebauten Level in **Kapitel** (`id`, `title`, `intro`, `levels`).
  - Jeder Eintrag hat `levelId`, optional `optional: true` (Knobel-Level) und `concepts` (Begriffe aus dem Lexikon, die das Level einführt).
  - Ein optionales Level zweigt vom vorangehenden Hauptlevel seines Kapitels ab. Jedes Kapitel beginnt mit einem Hauptlevel.
- Die Reihenfolge in `builtin-levels.json` entspricht dem Lernpfad (Test).
- Hauptlevel werden fortlaufend nummeriert; Knobel-Level haben keine Nummer.
- „Weiter mit …“ führt zum nächsten Hauptlevel. Nach einem Hauptlevel mit Abzweigung bietet der Abschluss zusätzlich „Knobel-Level: …“ an.
- Alle Level bleiben jederzeit offen (PD-008); eine Station ist „als Nächstes empfohlen“ markiert, nämlich das erste nicht abgeschlossene Hauptlevel.

### Lernpfad-Karte
- Die Karte wird vollständig aus den Daten berechnet (`src/ui/learn/path-layout.ts`).
  - Hauptlevel im Zickzack über zwei Spuren, Knobel-Level auf der dritten Spur neben ihrem Hauptlevel, mit gestrichelter Verbindung.
  - Der Weg läuft über Kapitelgrenzen weiter und ist ein dekoratives SVG (`aria-hidden`).
- Semantisch ist jedes Kapitel eine geordnete Liste von Links. Der Name eines Links entsteht aus dem Inhalt (WCAG 2.5.3): „Level n: Titel, Status, Schwierigkeit …“.
- Für neue Level wird nur die JSON-Datei geändert, es gibt keine handgezeichneten Grafiken.

### Level mit Schwierigkeit 0 (Direktsteuerung)
- Das Levelformat erhält ein optionales Feld `mode: "program" | "direct"` (fehlt = `program`).
  - `metadata.difficulty` erlaubt jetzt 0 bis 5; 0 steht für Direktsteuerung (eingebaute Level: Test erzwingt die Kopplung, Leveleditor stellt sie beim Wechsel ein).
  - Neu ist außerdem `metadata.story` (höchstens 300 Zeichen).
  - Die Schemaversion bleibt 1: Die Felder sind optional und rückwärtskompatibel, und v1 ist noch nicht veröffentlicht.
  - `mode` gehört zur Level-Semantik: Ein Wechsel erzeugt nach begonnener Arbeit eine neue Revision (PD-004).
- In einem Direkt-Level steuert das Kind den Panda mit Knöpfen auf einer Übungskopie der gewählten Testwelt.
  - Fehlgeschlagene Aktionen ändern nichts und zählen nicht. „Schritt zurück“ nimmt Aktionen zurück; das `maxSteps` der Testwelt begrenzt die Zahl der Aktionen.
  - „Fertig – Panda hält an“ gilt als normaler Halt; danach werden die Kriterien auf der gesteuerten Welt geprüft (`checkDirectAttempt`).
  - Das Level ist abgeschlossen, wenn alle Pflichtwelten so bestanden sind.
- Direkt-Level haben weder Programm, Tabelle, Graph und Debugger noch „Alle Welten testen“.
- **Referenzlösungen:**
  - Für eingebaute Direkt-Level ist die Referenz ein Automat ohne Sensoren, dessen einzige Regel die Aktionsfolge ausführt. So prüft dieselbe Engine-CI alle Level.
  - Eigene Direkt-Level übernehmen die gesteuerte Folge als Referenz (`actionSequenceAutomaton`, je 20 Aktionen ein Zustand).
- Die **Einführung** (PD-009) läuft jetzt im ersten Programm-Level mit den Schritten „erste Regel“ und „Ausführen“. Die Direktsteuerung lernen die Kinder vorher in Kapitel 1.
  - Programm-Level im Lernmodus zeigen „Panda direkt steuern“ nicht mehr; die Sandbox behält es (PD-009).

### Inhalte
- **32 eingebaute Level in 7 Kapiteln:** 5 Direkt-Level (Schwierigkeit 0), 27 Programm-Level (Schwierigkeit 1 bis 5), davon 5 Knobel-Level.
  - Kapitel: Den Panda kennenlernen, Erste Programme, Blüten sammeln und pflanzen, Bonsai im Kübel, Wege finden, Zählen und merken, Labyrinthe.
  - Neue Techniken: Aktionsfolgen, Umwege in einer Regel, Blüte als Merkzeichen, Zählen und Parität mit Zuständen, Rechte-Hand-Regel, Beet in Schlangenlinien.
  - Nur Mechaniken aus v1, keine neuen Objekte oder Sensoren.
- **Schwierigkeit als Richtwert**, nicht berechnet:
  - 0: Direktsteuerung
  - 1: ein Zustand, höchstens ein Sensor
  - 2: ein Zustand mit mehreren Sensoren oder langen Aktionsfolgen
  - 3: zwei Zustände
  - 4: drei Zustände, Zählen oder Wandfolgen
  - 5: große Kombinationen (Labyrinthe mit Sackgassen, vier Zustände)
  - Dazu angepasst: L03 von 3 auf 2 und L06 von 2 auf 1. Das sind nur Metadaten; die Revisionen bleiben.
- **Jedes eingebaute Level** hat:
  - eine Zeile vom Panda (`story`, nie eine Erfolgsregel)
  - mindestens zwei gestufte Tipps: Anstoß, konkreter Hinweis, fast die Lösung
- **Jede Ortsangabe** der Aufgabentexte wird gegen alle Testwelten geprüft (wie in ADR-034).
- **Lesbarkeit wird getestet**, für Aufgaben, Panda-Sätze, Tipps, Kapiteltexte und Lexikon: kein Satz über 20 Wörter, im Mittel höchstens 12 Wörter, immer du-Form.
- **Lexikon** (`src/content/glossary.json`):
  - 20 Fachbegriffe mit kindgerechter Erklärung.
  - Ein Level führt seine neuen Begriffe als aufklappbare Zeile „Neu: Sensor, Bedingung, …“ ein. Sie ist zugeklappt, damit die Welt sofort sichtbar bleibt.
  - Die Hilfe zeigt das ganze Lexikon.

### Spielgefühl ohne Belohnungen
- **Rückmeldungen beim Ergebnis:**

  | Ergebnis | Titel | Text |
  |---|---|---|
  | Fehler | „Autsch!“ | die konkrete Ursache (z. B. Felsen im Weg) und ein Hinweis auf „debuggen“ |
  | Schrittlimit | „Puh, das dauert zu lange!“ | „schläft vor Müdigkeit ein“ und die Frage nach der Regel zum Stopp-Zustand |
  | Ziel verfehlt | „Fast!“ | wie bisher |

- **Reaktionen über dem Panda:**
  - Stern mit „!“ bei einem Fehler (auch in der Direktsteuerung)
  - „Zz“-Blase am Schrittlimit
  - Statisch gezeichnet, also auch bei reduzierter Bewegung sichtbar
- **Pfotenspur:**
  - Die Felder, die der Panda im aktuellen Lauf oder in der Direktsteuerung verlassen hat, zeigen einen Pfotenabdruck in Laufrichtung. Ältere verblassen.
  - Höchstens 300 Abdrücke.
  - Berechnet aus Startwelt und ausgeführten Aktionen (`src/simulation/trail.ts`), ohne erneute Simulation.
- **Blütenkonfetti** beim Levelabschluss, einmalig; entfällt bei reduzierter Bewegung.
- Keine Punkte, Sterne, Zeiten, Ranglisten oder sammelbaren Gegenstände (PD-009). Keine Geräusche.

### Kleine Bildschirme
Unter 1024 px Breite steht der Satz des Pandas über der Welt, die Aufgabe mit Begriffen und Tipps darunter. So bleibt die Welt trotz der ausführlicheren Texte im ersten Bild (Rückmeldung zu M5). Status und „Kopieren“ teilen sich auf Telefonen eine Zeile.

## Alternativen
- **Lernpfad als handgezeichnete Karte:** schön, aber jede Änderung am Pfad hätte neue Grafiken verlangt (gegen die Vorgabe).
- **Direkt-Level als Programm-Level mit verborgenem Editor:** Das Kind hätte trotzdem einen Automaten gebraucht; „Fertig“ als Halt ist ehrlicher und einfacher.
- **Neue Schemaversion 2:** unnötig, solange alle Felder optional sind und keine Version veröffentlicht ist. Eine spätere inkompatible Änderung bekommt eine echte Migration (ADR-032).
- **Fachwörter durch Kinderwörter ersetzen:** vom Projektinhaber verworfen.
- **Wachsender Garten, Knobelfragen als Bonus, Geräusche:** vom Projektinhaber verworfen bzw. zurückgestellt.
- **Konzept-Kasten immer offen:** schob auf Telefonen die Welt aus dem ersten Bild (E2E-Test).

## Konsequenzen
- Neue Dateien: `learn-path.json`/`.ts` und `glossary.json`/`.ts` in `src/content`. Die UI liest sie über `src/state/learn-path.ts` (Modulgrenzen ADR-019).
- Levelformat:
  - `fixtures/schemas/level-v1.schema.json` um `mode` und `metadata.story` erweitert, `difficulty` ab 0.
  - Grenzen in `src/core/limits.ts` (`storyMaxLength`, `difficultyMin`/`difficultyMax`).
- Simulationszustand: Verlauf der Direktsteuerung (`practiceHistory`, `practiceLog`, `undoDirectAction`) und ein optionales Aktionslimit.
- Leveleditor: Felder „Lösungsweg“ und „Satz des Pandas“.
- Bestehende Fortschritte bleiben gültig: Die neun bisherigen Level behalten IDs, Welten und Revision 1.

## Test-/Compliance-Nachweis
- Inhalte:
  - `tests/golden/reference-levels.test.ts`: alle 32 Referenzen mit der echten Engine.
  - `tests/golden/learn-path.test.ts`: Struktur, Begriffe, Schwierigkeit 0 nur bei Direkt-Leveln, Tipps und Panda-Satz, Lesbarkeit.
  - `tests/golden/level-descriptions.test.ts`: Ortsangaben aller neuen Level gegen alle Testwelten.
- Unit:
  - `src/state/levels.test.ts`: Direkt-Modus, Zurücknehmen, Limit, Referenz aus Aktionsfolge, Einführung.
  - `src/core/level-commands.test.ts`: Schwierigkeit 0, Satz des Pandas, Modus in der Semantik.
  - `src/ui/learn/path-layout.test.tsx`: Kartenlayout.
  - `src/simulation/trail.test.ts`: Spur.
  - `src/render/layout.test.ts`: Pfotenabdrücke.
- E2E `e2e/levels.spec.ts`: Lernpfad-Karte mit axe, Direkt-Level vollständig, Aktionslimit, Einführung im ersten Programm-Level, Welt auf Telefonen sofort sichtbar.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
