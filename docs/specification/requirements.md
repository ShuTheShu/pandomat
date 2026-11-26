# Vollständige Produktspezifikation – Panda Garden v1

**Status: Normativ.** Gültigkeit: erster vollständiger Funktionsstand (Web/PWA und Android-Emulator). Bei Konflikten gelten [`accepted-product-decisions.md`](accepted-product-decisions.md), [`game-semantics.md`](game-semantics.md) und [`diagnostics-and-run-status.md`](diagnostics-and-run-status.md) vor diesem Dokument und vor älteren Illustrationen oder Beispieltexten.

## A. Ziel, Zielgruppen und Produktumfang

Panda Garden ist eine deutschsprachige, eigenständig entwickelte, offlinefähige Lernplattform für den Informatikunterricht ab Klasse 7. Die Anwendung soll die Entwicklung und das Verständnis **deterministischer Mealy-Automaten** ermöglichen, indem eine Spielfigur im Rastergarten durch boolesche Sensorbedingungen gesteuert wird. Nutzer können eigene Welten/Level entwerfen, Programme ausführen und nachvollziehbar debuggen. Die Bedienung soll für Lernende verständlich und für Lehrkräfte im Unterricht praktikabel sein.

Die App bietet zwei gleichberechtigte Nutzungspfade: (1) **Lernmodus** mit vorhandenen Leveln, Lernfortschritt und mehreren verpflichtenden Testwelten; (2) **Sandbox** mit frei bearbeitbarer Welt und eigenem Automaten. Der **Leveleditor** ist ein eigener dritter Arbeitsmodus für *alle* Anwender, ohne Login oder Rollen. Keine Online-Konten, Telemetrie, Cloud-Synchronisation oder Werbung.

## B. Streng begrenzter Release-1-Scope

Spielmechanisch existieren **exakt**: Panda, Kirschblüte, Felsen, Bonsai im Kübel, Boden. Keine Tore, Druckplatten, Portale, Eisflächen, echte Inventare, zusätzlichen Sensoren, Aktionen, weiteren Automatenarten oder Blockly-/Python-Programmiereditoren. Visuelle Dekorationen wie Kirschbaum, Steinlaterne, Teich, Holzbrücke, Blumenhecke sind **nicht spielmechanisch** und dürfen kein Rasterfeld blockieren. Ein Zielfeld darf als unsichtbare Aufgabenbedingung mit Koordinaten vorkommen, aber nicht als neuer interaktiver Objekttyp.

**Aktionen (genau fünf):** `move`, `turnLeft`, `turnRight`, `pickBlossom`, `placeBlossom`.

**Sensoren (genau fünf):** `rockFront`, `rockLeft`, `rockRight`, `bonsaiFront`, `onBlossom`. Der in älteren Unterlagen verwendete Name `potFront` bezeichnet denselben Bonsai-Sensor und ist höchstens als ausdrücklich versionierter Import-Alias zu behandeln; keine sechste Fähigkeit.

Die formalen Regeln stehen in [`game-semantics.md`](game-semantics.md). Es gilt: unbegrenztes Ablegen von Blüten ohne Inventar, höchstens eine Blüte je Feld, Blüten sind mit Panda und Bonsai überlagerbar, Bonsai schiebbar, Felsen nicht; Torus-Ränder.

## C. Spielfeld und Welteditor

- Raster mindestens 3 × 3; integer Positionen und vier Blickrichtungen, Koordinaten `(0,0)` oben links.
- Weltbegehbarkeit und Blicke folgen in v1 ausschließlich der Topologie `torus`, einschließlich Bonsai-Schieben über Ränder.
- Welteditor: Welt neu, Größe wählen, Raster ein/aus, Panda setzen/drehen, Blüte/Felsen/Bonsai platzieren, entfernen, Mehrfachplatzierung, Drag/Pan/Zoom, Undo/Redo, Reset, Validierung aller Belegungsregeln.
- Dekorationen liegen auf getrennten Ebenen, dürfen Spiellogik nicht ändern und bleiben bei großen Welten performant.
- Beim Wechsel von Weltdefinition zu Simulation wird ein Snapshot genommen, kein Objekt der editierbaren Ursprungswelt live verändert.

## D. Mealy-Programmiermodell

Ein Programm besitzt endlich viele benannte normale Zustände, genau einen Startzustand und einen vordefinierten terminalen Stop-Zustand. **Jeder normale Zustand hat seine eigene Auswahl von 0–5 aktiven Sensoren.** Jede Transition umfasst eine Bedingung über diese Sensoren mit Werten `true`, `false`, `any`, **höchstens eine Aktion** (auch keine, PD-011) und einen Folgezustand. Nicht ausgewählte Sensoren beeinflussen Übergänge nicht.

- Pro Zustand/Eingabesituation darf höchstens eine Transition passen; `any`-Überlappung ist ein Validierungsfehler.
- Fehlende Transitionen bleiben im Editor zulässig, stoppen die Ausführung bei Eintritt aber mit klarer Diagnose.
- In einem Zustand ohne aktive Sensoren ist maximal eine bedingungslose Regel widerspruchsfrei.
- Ein logischer Simulationsschritt: Sensoren lesen → Transition ermitteln → alle Aktionen atomar anwenden → Folgezustand aktualisieren → Snapshot in Historie schreiben.
- Fehler in einer beliebigen Teilaktion: vollständiger Rollback des Schrittes, `error` als Ergebnisstatus; kein partiell veränderter Weltzustand.
- `haltedNormally` (Stop erreicht), `paused`, `stoppedByUser`, `error`, `stepLimitExceeded` und `running` klar unterscheiden.
- Schrittlimit im Level je Testwelt konfigurierbar, in der Sandbox über die Einstellungen (PD-005); kein unbegrenzter synchroner Run-to-Completion auf dem UI-Thread.

## E. Programmeditoren

**Grapheneditor (React Flow):** Zustände und Transitionen per Mausklick, Touch oder Tastatur erzeugen und bearbeiten; Knoten verschieben, Start/Stop markieren, Selbstkanten, Bedingungen und die Aktion editieren, Auswahlzustände/Fehler visualisieren, Pan/Zoom, Undo/Redo. Der Stop-Zustand hat keine ausgehenden Transitionen.

**Übergangstabelle:** denselben Automaten als strukturierte, zugängliche, editierbare Tabelle präsentieren. Zustandsweise Aktivierung der Sensoren, Bedingungen je Transition, eine Aktion je Transition (Auswahlfeld), Folgezustand. Editor und Tabelle sind **zwei Ansichten desselben serialisierbaren Fachmodells**, keine gegenseitigen Datei-Konverter. Warnungen und Fehler sind an beiden Stellen konsistent.

Auf Smartphones ist die Tabelle **primär**, Graph alternativ. Kein eigener Blockly-Editor in v1, auch wenn ein historisches Motivbild solche Blöcke zeigt.

## F. Simulation und Debugger

Start, Pause/Fortsetzen, Stopp, Reset, Einzelschritt vorwärts/rückwärts, Geschwindigkeitsregler und optional Breakpoints erst nach stabiler Basisausführung. Der Debugger zeigt aktiven Zustand und Übergang, aktivierte Sensoren samt Wahrheitswerten, ausgeführte Aktionen, Koordinaten, Ausrichtung, Schrittzähler und fachlich genaue Fehlermeldungen. Historie speichert vollständige reproduzierbare Zustände und kann auf vorherige Snapshots zurückspringen. Größe/Limit der Historie dokumentieren.

Simulation läuft auf unveränderlichen Snapshots von Welt und Automat; Programmänderungen invalidieren oder beenden aktive Läufe, anstatt sie stillschweigend rückwirkend anzupassen. Rendering/Animationen sind nachgelagert und verändern nie den Kernzustand. Die vollständige Ausführung muss headless möglich sein.

## G. Aufgaben-/Leveleditor

**Level = Metadaten + Hauptwelt + Erfolgskriterien + 0..N zusätzliche Testwelten + Schrittlimit + optionale Hinweise.** Jede Testwelt ist sichtbar, einzeln ausführbar und vollständig debuggbar; alle verwenden **denselben** Automaten, starten aber auf separaten Snapshots. Alle Pflichtwelten müssen erfolgreich und **regulär im Stop-Zustand** beendet werden. Verdeckte Prüfungstests sind explizit kein Release-1-Feature.

Leveleditor für **alle**, als eigenständiger Modus: Welt bearbeiten, Metadaten, Ziele, Testwelten, Vorschau, Validierung, Duplizieren, Dateiimport/-export. Eingebaute Level nicht direkt editierbar; als neues eigenes Level kopierbar. Eigene Level mit fehlender Referenzlösung: `Lösbarkeit nicht bestätigt`.

**Eingebaute Level**: mindestens sechs, jedes mit maschinenlesbarem Referenz-Mealy-Automaten passend zur Levelrevision. Referenzautomat muss alle verpflichtenden Testwelten mit der **echten Core Engine in CI** bestehen, sonst Release-Blocker. Referenzautomat darf aus Lernansicht ausgeblendet und nur in Entwickler-Fixtures liegen. Einen allgemeinen Solver braucht v1 nicht.

## H. Lokale Daten und Austausch

IndexedDB: Projektbibliothek, eigene Level, Level-Revisionen, Arbeitsstand und Fortschritt. Fortschrittsschlüssel mindestens `(levelId, levelRevision)` mit `notStarted/inProgress/completed`; nur alle bestandenen Pflichtwelten führen zu `completed`. Alte Revisionen behalten ihren Abschluss, neue nicht automatisch. Dateiimport/-export: `.pgworld.json`, `.pglevel.json`, `.pgproject.json`, `.pgpack.json` sowie ein umfassendes lokales Backup mit Fortschritt. Der Import ist schema-validiert, darf keine Codes ausführen und überschreibt nicht stillschweigend.

Die Anwendung läuft nach Initialinstallation/erstem vollständigem Laden offline. Nutzer werden auf das Risiko von Browserdaten-Löschung/Deinstallation ohne Backup hingewiesen. Eine lokale Auto-Sicherung, Recovery-Strategie und Migrationspfade sind vorzusehen.

## I. Plattformen und UX

Gemeinsame React-/TypeScript-Codebasis, PixiJS-2D-Raster, React Flow, Vite/PWA, Capacitor für Android. Desktop: Welt/Automat/Debugger parallel sichtbar. Tablet: angepasste Zwei-Spalten- oder umschaltbare Ansichten. Smartphone: Welt, Tabelle, Graph, Debugger als klar erreichbare Arbeitsbereiche; Tabelle zuerst. Touch-Ziele groß, kein Hover-Zwang, sichtbare Fokuszustände, Tastaturnavigation, reduzierte Bewegung, Screenreader-Beschriftung und farbunabhängige Warnhinweise. 20×20-Felder müssen per Zoom/Pan plus Überblick zugänglich sein; kleine Sprites dürfen nicht unlesbar zusammengedrückt werden.

Android v1: **Emulator** als verbindliches Testziel, keine echte Store-Veröffentlichung oder Signaturschlüssel in Git. Build und Installationsprozess dokumentieren. PWA-Offline-Verhalten und Android-Pause/Wiederaufnahme prüfen.

## J. Grafikregeln

Soft Flat Cartoon (ca. 80 %) + warmer Storybook-Einfluss (ca. 20 %). Eigenständige Assets, konsistente Panda-Proportionen in Nord/Ost/Süd/West (Süd mit sichtbaren Augen), sanfte nachvollziehbare Animationen. **Blüte behält an jeder Stelle und in jedem Animationsstadium dieselbe Spielfeldgröße**; ein Sammeleffekt darf durch Position/Opacity entstehen, nicht Schrumpfen. Auf kleiner Kachel: Blüte deutlich kleiner als Panda; ein Felsen klar innerhalb einer Kachel; Bonsai ein eigenständiges Kübelobjekt. Bei Blüte + Panda oder Blüte + Bonsai wird die Blüte in verständlicher Überlagerung oder mit einer separaten unveränderten Größenanzeige sichtbar gehalten. Kein Boni-/Figurenüberdecken, das eine völlig falsche Belegung suggeriert. Bildreferenzen sind nicht spieltechnisch maßstabsgetreu.

## K. Lernfortschritt und Hilfen

Interaktiver Einstieg vom manuellen Bewegen zum ersten Sensor-Transition-Automaten. Kein überfordernder Ersteinstieg mit allen Funktionen. In Aufgabenmodus Fortschrittsanzeige lokal, wiederholbare Level, optionale abgestufte Hinweise. Keine verpflichtenden Scores, Ranglisten oder künstlichen Gamification-Belohnungen.

## L. Teststrategie und Abnahme

Vollständige Testabnahme: [`docs/testing/acceptance-matrix.md`](../testing/acceptance-matrix.md), [`docs/specification/acceptance-criteria.md`](acceptance-criteria.md). Core Engine mindestens 90 % Statement-/Branch-Coverage; Golden Tests inkl. Torus-Sensoren, Bonsai + Blüte, atomare Rollbacks; mehrere Testwelten und Reference-Automaton-CI; Browser E2E + visuelle Regression, Android-Emulator-Tests für Editor, Ausführung, Persistenz. Tests dürfen keine Funktion vortäuschen, die nur mocked ist.

## M. Versionierung, Sicherheit, Lizenzen

Semantisch versionierte JSON-Schemas und Migrationsprüfungen. JSON-Importgrenzen (Größe, Tiefe, Anzahl Knoten/Transitions/Welten) festlegen und testen. Keine Ausführung fremden Codes aus Leveldateien. Sicherheits- und Recovery-Dokumentation. Drittanbieter-Lizenzen für npm und Android inklusive Notice-Dateien prüfen und Git-versionieren. **Eigenes Projekt hat noch keine beschlossene Lizenz**, keine Root-`LICENSE` erzeugen. Keine fremden Kara- oder KaraWeb-Dateien verwenden.

## N. Explizite Nicht-Ziele v1

Keine Multiuser-Funktion, Cloud, Prüfungsgeheimhaltung, Editor für andere Automatenarten, Inventar, kommerzielles Businessmodell, In-App-Purchases, Echtzeit-Multiplayer, alte Kara-Dateiimporte, Store-Release-Keys, native iOS-App oder Hintergrund-Sync.
