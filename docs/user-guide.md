# Panda Garden – Anleitung

Diese Anleitung ist für Lehrkräfte und Eltern. Kinder brauchen sie nicht: Die App erklärt sich im Lernpfad selbst, mit Tipps und einem Lexikon. Stand: Version 1.0.0-rc.1 (Web).

## Worum es geht
Ein Panda läuft durch einen Garten. Er kann vorwärts gehen, sich drehen und Blüten aufheben oder ablegen. Sensoren sagen ihm, ob vor, links oder rechts von ihm ein Felsen steht, ob ein Bonsai vor ihm steht und ob er auf einer Blüte steht. Kinder bringen ihm Aufgaben bei, indem sie einen **Automaten** bauen: Zustände und Regeln der Form „Wenn die Sensoren das melden, dann tu das und wechsle in diesen Zustand“. Jede Regel führt höchstens **eine** Aktion aus; für mehrere Aktionen nacheinander braucht man mehrere Zustände. Genau so funktionieren Mealy-Automaten: ein Ausgabesymbol pro Übergang.

Der Garten hat keine Mauer: Wer rechts hinausgeht, kommt links wieder herein (Torus).

## Starten
- Die App läuft im Browser (aktuelles Chrome, Edge, Firefox oder Safari) auf Computer, Tablet und Telefon.
- Nach dem ersten vollständigen Laden funktioniert sie **ohne Internet**. Sie lässt sich über das Browsermenü als App installieren.
- Es gibt **kein Konto**. Alles wird nur in diesem Browser auf diesem Gerät gespeichert.

## Lernen
Unter **Lernen** führt ein Gartenweg durch 32 Level in 7 Kapiteln.

| Kapitel | Inhalt |
|---|---|
| 1 Den Panda kennenlernen | Steuern mit Knöpfen, ganz ohne Programm (Schwierigkeit 0) |
| 2 Erste Programme | eine Regel, Zustandsketten (eine Aktion pro Regel), der erste Sensor |
| 3 Blüten sammeln und pflanzen | mehrere Sensoren, „egal“ in Bedingungen |
| 4 Bonsai im Kübel | Schieben, versteckte Blüten, zwei Zustände |
| 5 Wege finden | Umwege, Lücken, Hin und her, Runden über den Rand |
| 6 Zählen und merken | Zustände als Gedächtnis: zählen, gerade/ungerade |
| 7 Labyrinthe | die Rechte-Hand-Regel |

- Abzweigungen mit **Puzzleteil** sind freiwillige Knobel-Level. Alle Level sind jederzeit offen; der Weg ist eine Empfehlung.
- In jedem Level sagt der Panda einen Satz, darunter steht die genaue Aufgabe. „Neu: …“ erklärt neue Fachbegriffe, und **Tipps** lassen sich einzeln aufdecken (ohne Wertung).
- **„‹Welt› testen“** spielt den Lauf animiert ab; Tempo, Pause und Stopp sind einstellbar. Erst wenn die gewählte Welt bestanden ist, lässt sich „Alle Welten testen“ drücken. Das Programm muss in **allen Testwelten** funktionieren, deshalb hilft Abzählen nicht.
- Bei einem Fehler zeigt der Panda einen Stern, die Meldung nennt die Ursache, und **„debuggen“** führt Schritt für Schritt durch den Lauf. Die Pfotenspur zeigt den gelaufenen Weg.
- Über Tabelle und Graph erklärt **„Hilfe: So baust du ein Programm“**, was Zustände und Regeln sind und wann man neue braucht. Solange ein Programm noch keine Regel hat, ist die Hilfe aufgeklappt.
- Auf großen Bildschirmen haftet der **Debugger als Leiste** am unteren Rand: Welt, Programm und Debugger sind zugleich sichtbar. Das Mausrad scrollt die Seite; **gezoomt** wird mit Strg (⌘) + Mausrad, mit zwei Fingern oder mit den Lupen.
- Es gibt bewusst **keine Punkte, Sterne, Zeiten oder Ranglisten**. Ein geschafftes Level wird gefeiert und auf dem Weg abgehakt.

## Sandbox
In der **Sandbox** gestalten Kinder eigene Welten (Panda, Felsen, Bonsai, Blüten; 3 × 3 bis 20 × 20 Felder) und probieren Programme frei aus, auch mit „Panda direkt steuern“. Projekte lassen sich unter **Projekte** speichern, umbenennen, exportieren und frühere Versionen wiederherstellen.

## Eigene Level erstellen
Unter **Level erstellen** entstehen eigene Aufgaben, ohne Anmeldung:
- **Titel, Satz des Pandas, Aufgabentext und Tipps.** Der Aufgabentext sollte genau sagen, was in allen Testwelten gilt.
- **Lösungsweg:** „Programm schreiben“ oder „Panda direkt steuern“ (Schwierigkeit 0).
- **Testwelten** mit **Zielen**, zum Beispiel „Keine Blüte übrig“ oder „Panda auf Feld (3 | 5)“, und einem Schrittlimit. Am besten mehrere Testwelten, damit nur allgemeine Lösungen bestehen.
- **„Ausprobieren“** öffnet das Level im Lernmodus. Wer es löst, kann die Lösung als **Referenzlösung** übernehmen. Dann gilt das Level als „lösbar bestätigt“.
- Eingebaute Level sind schreibgeschützt; **„Als eigenes Level kopieren“** erzeugt eine bearbeitbare Kopie.

## Teilen in der Klasse
- **Level exportieren** erzeugt eine Datei `name.pglevel.json`, **Levelpaket exportieren** mehrere Level in einer Datei. Lernstände sind darin nie enthalten.
- Die Kinder importieren die Datei unter Level erstellen → **„Level oder Paket importieren“**. Vor dem Import zeigt eine Übersicht jeden Eintrag. Vorhandenes wird nie still überschrieben.

## Sichern und wiederherstellen
- **Einstellungen und Hilfe → Backup exportieren** sichert Projekte, eigene Level und den Fortschritt in einer Datei `.pgbackup.json`.
- Daten im Browser können verloren gehen: beim Löschen der Browserdaten, im privaten Modus oder auf einem anderen Gerät. **Regelmäßig ein Backup machen**, vor allem auf gemeinsam genutzten Schulgeräten.
- Beim Einlesen eines Backups bleiben vorhandene Einträge standardmäßig erhalten. Ersetzen geschieht nur nach ausdrücklicher Wahl; Abschlüsse gehen nie verloren.

## Barrierefreiheit
- Alles lässt sich mit der **Tastatur** bedienen. Die Übergangstabelle ersetzt das Zustandsdiagramm vollständig, und die Welt hat eine Textbeschreibung („Objekte in dieser Welt“).
- **„Bewegung reduzieren“** in den Einstellungen schaltet Animationen ab; die Systemeinstellung des Geräts wird ohnehin beachtet.
- Automatisch geprüft ist die App mit axe nach WCAG 2.2 AA. Ein manueller Durchgang mit Screenreader steht noch aus (siehe Abschlussbericht).

## Datenschutz
Panda Garden sendet keine Daten: kein Konto, keine Cloud, keine Analytik, keine Werbung, keine Schriften oder Bibliotheken von fremden Servern. Dateien entstehen nur, wenn jemand bewusst exportiert.

## Häufige Fragen
- **„Neue Version verfügbar – neu laden“:** Die App wurde aktualisiert. Neu geladen wird erst nach einem Klick, die Arbeit ist vorher gespeichert.
- **„Schreibgeschützt“ in den Einstellungen:** Die gespeicherten Daten stammen von einer neueren App-Version. Die App ändert sie dann nicht. Lösung: die neuere Version öffnen oder ein Backup einlesen.
- **Ein Level zeigt „Neue Version verfügbar – erneut lösen“:** Die Aufgabe wurde geändert. Der alte Abschluss bleibt sichtbar, die neue Version ist noch offen.
