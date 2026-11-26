# Versionshinweise

## 1.0.0-rc.1 – Web/PWA (26.11.2026)

Erster Release-Kandidat der Web-Version. Was noch bis 1.0.0 fehlt: ADR-036 und der Abschlussbericht (`docs/development/release-report-web.md`).

### Lernen
- **32 eingebaute Level in 7 Kapiteln**, als Gartenweg mit Knobel-Abzweigungen. Schwierigkeit 0 bis 5: von Direktsteuerung ohne Programm bis zu Labyrinthen.
- Jedes Level hat:
  - einen Satz vom Panda
  - eine genaue Aufgabe
  - gestufte Tipps
  - neue Fachbegriffe mit kindgerechter Erklärung („Neu: …“); alle Begriffe stehen im Lexikon in der Hilfe
- **Testen:**
  - Welt für Welt mit animiertem Lauf, einstellbarem Tempo, Pause und Stopp
  - danach „Alle Welten testen“
  - großes Ergebnisbanner und Abschluss mit Blütenkonfetti
- **Kindgerechte Rückmeldungen:**
  - „Autsch!“ mit Ursache bei Fehlern, „Puh, das dauert zu lange!“ am Schrittlimit
  - Reaktionen über dem Panda
  - Pfotenspur des gelaufenen Wegs
- **Geführte Einführung** im ersten Programm-Level; Fortschritt pro Level-Revision.

### Programmieren
- Mealy-Automaten mit bis zu fünf Sensoren pro Zustand, bearbeitbar als **Übergangstabelle** oder **Zustandsdiagramm** (ein gemeinsames Modell, Undo/Redo).
- **Debugger** mit Einzelschritt vorwärts und zurück, Verlauf, Sensorwerten und letzter Regel.
- **Sandbox** mit Welteditor (3 × 3 bis 20 × 20, Torus) und „Panda direkt steuern“.

### Eigene Level und Austausch
- **„Level erstellen“** für alle, ohne Anmeldung:
  - mehrere Testwelten, Ziele, Schrittlimits, Tipps
  - Lösungsweg Programm oder Direktsteuerung
  - Referenzlösung bestätigt die Lösbarkeit
- **Export/Import** von Welten, Leveln, Levelpaketen und Projekten; **Backup** von allem. Vorher zeigt eine Prüfübersicht jeden Eintrag; nichts wird still überschrieben.

### Speicherung, Offline, Sicherheit
- Automatische Speicherung im Browser (IndexedDB) mit den letzten fünf Versionen je Projekt und Level. Beschädigte Einträge kommen in eine Quarantäne statt verloren zu gehen.
- Nach dem ersten Laden **offline** nutzbar (PWA). Neue Versionen werden angeboten, nie erzwungen.
- Strenge Content Security Policy ohne `unsafe-eval`; Importe werden in Größe, Tiefe, Schema und Semantik geprüft.
- Kein Konto, keine Cloud, keine Telemetrie.

### Barrierefreiheit
- Tastaturbedienung, Textbeschreibung der Welt, „Bewegung reduzieren“.
- axe ohne ernste oder kritische Verstöße in Chromium, Firefox und WebKit, auf Desktop, Tablet und Telefon.

### Bekannte Grenzen
- **Android** folgt mit M8; es gibt noch keinen Android-Build.
- Ein **manueller Durchgang** mit Screenreader und nur mit Tastatur steht aus.
- **Dekorationen** (Laternen, Teiche …) werden gespeichert, aber noch nicht gezeichnet.
- **Mehrere offene Tabs** gleichen sich nicht ab; je Dokument gewinnt die letzte Speicherung.
- In Playwrights Firefox stürzt das Prüfwerkzeug axe bei einer Levelseite nach Bedienung von Auswahlfeldern ab. Diese eine Prüfung ist dort ausgelassen (Entscheidung des Projektinhabers).
