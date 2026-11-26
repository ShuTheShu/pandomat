# Versionshinweise

## Nach 1.0.0-rc.1 – Ausführliche Einführungen (26.11.2026)

- **Willkommen im Garten** (PD-019, ADR-049): Die erste Einführung stellt den Panda, den Garten, Blüten, Felsen und Bonsais vor und erklärt jeden Knopf.
- **Mini-Welten:** In den ersten Einführungen steuerst du den Panda in einem kleinen Garten selbst.
- **Aktionen nach und nach:** Im ersten Level gibt es nur „Vorwärts“ und „Blüte aufheben“. Ablegen und Drehen kommen später dazu.
- **Jede Einführung motiviert:** Alle Einführungen haben jetzt eigene Texte, nicht nur Begriffe.

## Nach 1.0.0-rc.1 – Lernbuch (26.11.2026)

- **Einführungen auf der Pfadkarte** (PD-018, ADR-048): Vor jedem Level mit Neuem liegt eine Buch-Station. Sie wird blau, wenn du sie gelesen hast, und golden, wenn alle Aufgaben dazu geschafft sind. Die Level-Station führt direkt ins Level.
- **Lernbuch:** Ein neuer Menüpunkt zeigt alle Einführungen zum Nachlesen. Unter jeder Einführung stehen ihre Aufgaben mit Stand.
- **„Wie baue ich ein Programm?“** ist jetzt eine Frage in „Hilfe“.
- **Nochmal allein versuchen:** Hattest du viel Hilfe, schlägt die App nach dem Lösen vor, das Level noch einmal allein zu probieren. Das Level bleibt geschafft.
- „Einführung starten“ heißt jetzt „Rundgang: So funktioniert die Hilfe“.

## Nach 1.0.0-rc.1 – Eine Hilfe (26.11.2026)

- **Ein Knopf „Hilfe“** (PD-017, ADR-047) statt „Tipp anzeigen“ und „Was muss ich jetzt tun?“. Er fragt, wobei du Hilfe brauchst:
  - „Was muss ich nochmal tun?“ (die Aufgabe in anderen Worten)
  - „Gib mir einen Tipp“
  - „Ich komme gar nicht weiter“
  - nach einem Fehlschlag „Warum klappt es nicht?“, bei einem Fehler „Erkläre den Fehler“
- **Einführung:** Am Ende wählst du zwischen Vorführung, Schritt für Schritt mit Anleitung und gleich selbst probieren.

## Nach 1.0.0-rc.1 – Einführungsseiten (26.11.2026)

- **Einführung vor neuen Leveln** (PD-016, ADR-046): Bringt ein Level neue Begriffe oder Bedienelemente, erklärt sie vorher eine eigene Seite. Dort stehen Beispiele zum Ausprobieren und kleine Aufgaben „Probier es aus“. Danach geht es mit „Los geht's“ ins Rätsel.
- **Neu eingeführt:** Zustände anlegen und umbenennen, Rückgängig, die Graph-Ansicht, Testwelten, „egal“ und der Debugger.
- **Schritt am Element:** In Vorführung, Anleitung und „Was muss ich jetzt tun?“ steht am gelben Rahmen jetzt, was zu tun ist, statt nur „Hier!“.

## Nach 1.0.0-rc.1 – Rückmeldungen aus einem Test mit einem Kind (26.11.2026)

- **Sensoren nach und nach** (PD-015, ADR-045): Die ersten Programm-Level zeigen keine Sensoren. Danach kommt jeder Sensor in dem Level dazu, das ihn unter „Neu in diesem Level“ einführt.
- **Vorführung ansehen:** Wo neue Begriffe mit einer Anleitung kommen, baut und testet der Panda das Programm erst selbst vor. Danach übt man.
- **„Super, geschafft!“:** Nach dem Lösen führt ein Dialog direkt zum nächsten Level.
- **Ruhigere Hilfe:** „Was muss ich jetzt tun?“ ist ab dem dritten Programm-Level ein kleiner Knopf.
- **Tabelle:** weniger Text. „Zustand hinzufügen“ steht unter den Zuständen, und beim Folgezustand gibt es „+ Neuer Zustand“.
- **Touch:** Ein Finger auf Welt oder Diagramm scrollt die Seite; zwei Finger verschieben und zoomen.

## Nach 1.0.0-rc.1 – Hilfe beim Testen und Level neu beginnen (26.11.2026)

- **Einführung:** Im ersten Programm-Level öffnet sich „Was muss ich jetzt tun?“ von selbst und erklärt sich; die eigene Einführungskarte entfällt (ADR-043).
- **Hilfe beim Testen und Debuggen:** Die Hilfe sagt, was bei einem laufenden, angehaltenen oder gescheiterten Test zu tun ist, und führt zu „Einzelschritt“ und „Alle Welten testen“.
- **Fehler behoben:** Wurde das Programm während eines Tests geändert, stand unter der Welt ein wirkungsloses „Fortsetzen“. Jetzt erscheint wieder „… testen“.
- **Level neu beginnen:** setzt Programm, Ergebnisse, Tipps, Hilfe und Fortschritt eines einzelnen Levels zurück.
- **Fehler behoben:** Über `http` im lokalen Netz (zum Beispiel `pnpm preview --host` auf einem Tablet) blieb die Seite weiß, weil `crypto.randomUUID` dort fehlt. Ids entstehen jetzt auch ohne sicheren Kontext.
- **Programmhilfe** „So baust du ein Programm“: steht jetzt unter Tabelle und Graph, ist nur beim ersten Mal aufgeklappt und hat ein X zum Zuklappen (ADR-044).

## Nach 1.0.0-rc.1 – Profile und Neustart (26.11.2026)

- **Profile** (PD-014, ADR-042): mehrere Kinder an einem Gerät, jedes mit eigenem Lernpfad, eigenen Programmen, Projekten und Leveln. Die bisherigen Daten bilden das erste Profil „Mein Profil“. Profile haben kein Passwort.
- **Lernpfad zurücksetzen** in den Einstellungen: Fortschritt und Level-Programme des aktiven Profils werden gelöscht, Sandbox-Projekte und eigene Level bleiben.

## Nach 1.0.0-rc.1 – Akzeptoren und Anleitungen (26.11.2026)

- **Akzeptoren, Wörter und Sprachen** (PD-012, ADR-040):
  - Kapitel 8 „Wörter und Sprachen“ mit 9 Leveln, Kapitel 9 „Bunte Beete“ mit 5 Leveln
  - Der Panda liest ein Beet und sagt am Ende Ja oder Nein.
  - Vier Hilfestufen führen von „alles sichtbar“ bis zum klassischen DEA mit stillem Nein.
  - Neu sind Beispielwörter, Wortleiste, „Eigenes Wort testen“, „Mehr Hilfe anzeigen“ und „Fangzustand ergänzen“.
  - Leveleditor und Sandbox können Akzeptoren.
- **Weiße Blüten und der Sensor „Blüte?“** mit den Antworten keine, rosa oder weiß.
- **Anleitungen** (PD-013, ADR-041):
  - drei Anleitungs-Level, die jeden Klick zeigen, jeweils gefolgt von einer ähnlichen Aufgabe
  - „Was muss ich jetzt tun?“ in den ersten Programm-Leveln
- Ältere Dateien bleiben gültig; neue Felder sind optional (Schemaversion 1).

## Nach 1.0.0-rc.1 – Rückmeldungen des Projektinhabers (26.11.2026)

- **Eine Aktion pro Regel** (PD-011, ADR-037): Mehrere Aktionen nacheinander werden mit mehreren Zuständen gebaut. Ältere Programme mit mehreren Aktionen lassen sich weiter öffnen; „In Einzelschritte aufteilen“ wandelt sie mit einem Klick um.
- **Eindeutige Aufgaben:** Alle 32 Level geprüft. „Einmal rundherum“ (neue Version) ist jetzt ein Gang zwischen Felsenreihen mit einer Blüte zum Einsammeln; „Hin und her“ (neue Version) hat Felsenwände oben und unten; „Mehrere Blüten“ (neue Version) prüft das Anhalten vor dem Felsen; klarere Texte in „Blüten pflanzen“, „Eine Blüte vor dem Felsen“ und „Blüte zum Bonsai bringen“.
- **Mausrad** scrollt die Seite auch über Welt und Zustandsdiagramm; Zoom mit Strg (⌘) + Mausrad, Pinch oder Lupen (ADR-038).
- **Debugger-Leiste** am unteren Rand: Welt, Programm und Debugger sind gleichzeitig bedienbar; die Programmspalte folgt der benutzten Regel.
- **Lernpfad** als Gartenweg mit Trittsteinen, grün gefärbten gegangenen Abschnitten, Pflanzen und dem Panda an der nächsten Station.
- **Hilfe „So baust du ein Programm“** und erklärende Texte in der Übergangstabelle.
- **Konzept** für Akzeptoren, Wörter und Sprachen: `docs/concepts/akzeptoren-und-sprachen.md` (nur Dokument, nicht umgesetzt).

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
