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
Unter **Lernen** führt ein Gartenweg durch 49 Level in 9 Kapiteln.

| Kapitel | Inhalt |
|---|---|
| 1 Den Panda kennenlernen | Steuern mit Knöpfen, ganz ohne Programm (Schwierigkeit 0) |
| 2 Erste Programme | eine Regel, Zustandsketten (eine Aktion pro Regel), der erste Sensor; mit zwei **Anleitungs-Leveln** |
| 3 Blüten sammeln und pflanzen | mehrere Sensoren, „egal“ in Bedingungen |
| 4 Bonsai im Kübel | Schieben, versteckte Blüten, zwei Zustände (mit Anleitung) |
| 5 Wege finden | Umwege, Lücken, Hin und her, Runden über den Rand |
| 6 Zählen und merken | Zustände als Gedächtnis: zählen, gerade/ungerade |
| 7 Labyrinthe | die Rechte-Hand-Regel |
| 8 Wörter und Sprachen | Akzeptoren: ein Beet lesen und Ja oder Nein sagen, in vier Hilfestufen |
| 9 Bunte Beete | rosa und weiße Blüten, der Sensor „Blüte?“, drei Zeichen |

- Abzweigungen mit **Puzzleteil** sind freiwillige Knobel-Level. Alle Level sind jederzeit offen; der Weg ist eine Empfehlung.
- In jedem Level sagt der Panda einen Satz, darunter steht die genaue Aufgabe. Neue Fachbegriffe erklärt vorher die Einführung. Hilfe gibt es über den Knopf **„Hilfe“** (ohne Wertung).
- **„‹Welt› testen“** spielt den Lauf animiert ab; Tempo, Pause und Stopp sind einstellbar. Erst wenn die gewählte Welt bestanden ist, lässt sich „Alle Welten testen“ drücken. Das Programm muss in **allen Testwelten** funktionieren, deshalb hilft Abzählen nicht.
- Bei einem Fehler zeigt der Panda einen Stern, die Meldung nennt die Ursache, und **„debuggen“** führt Schritt für Schritt durch den Lauf. Die Pfotenspur zeigt den gelaufenen Weg.
- Unter Tabelle und Graph erklärt **„Hilfe: So baust du ein Programm“**, was Zustände und Regeln sind und wann man neue braucht. Beim ersten Programm ist die Hilfe aufgeklappt, danach bleibt sie eingeklappt und öffnet sich mit einem Klick auf die Überschrift. Das X oben rechts klappt sie zu.
- Auf großen Bildschirmen haftet der **Debugger als Leiste** am unteren Rand: Welt, Programm und Debugger sind zugleich sichtbar. Das Mausrad scrollt die Seite; **gezoomt** wird mit Strg (⌘) + Mausrad, mit zwei Fingern oder mit den Lupen.
- **Anleitungen:** Drei Level zeigen Klick für Klick, wie man ein Programm baut. Ein gelber Rahmen markiert das Bedienelement, und daneben steht, was zu tun ist, und der Schritt ist erledigt, sobald das Programm ihn zeigt. Im Level danach baut man ein ähnliches Programm allein. In anderen Leveln mit Anleitung zeigt **„Hilfe“ → „Ich komme gar nicht weiter“** den nächsten Schritt. Beim Testen sagt die Hilfe auch, was gerade zu tun ist: zuschauen, fortsetzen, nach einem Fehlschlag mit „Einzelschritt“ debuggen, zuletzt alle Welten testen. Im ersten Programm-Level öffnet sich die Hilfe beim ersten Mal von selbst und erklärt sich; das ist die Einführung.
- **Sensoren nach und nach:** In den ersten Programm-Leveln gibt es keine Sensoren. Jeder Sensor kommt in dem Level dazu, dessen Einführung ihn erklärt. In eigenen Leveln und in der Sandbox stehen alle Sensoren zur Wahl.
- **Vorführung ansehen:** Wo ein Level neue Begriffe mit einer Anleitung einführt, kann man zuerst zuschauen. Der Panda baut das Programm Schritt für Schritt und testet es, ohne das eigene Programm zu verändern. Danach baut man es selbst.
- **Geschafft:** Nach dem Lösen eines Levels im Lernpfad führt der Dialog „Super, geschafft!“ direkt zum nächsten Level. „Hier bleiben“ schließt ihn.
- **Tabelle:** „Zustand hinzufügen“ steht unter dem letzten Zustand. Beim Folgezustand legt „+ Neuer Zustand“ gleich einen neuen Zustand an.
- **Touch:** Ein Finger auf Welt oder Diagramm scrollt die Seite, zwei Finger verschieben oder zoomen.
- **Hilfe:** Jedes Level hat einen Knopf „Hilfe“. Er fragt, wobei man Hilfe braucht. „Was muss ich nochmal tun?“ erklärt die Aufgabe in anderen Worten. „Gib mir einen Tipp“ deckt die Tipps einzeln auf. „Ich komme gar nicht weiter“ zeigt den nächsten Schritt der Anleitung, in Leveln ohne Anleitung den genauesten Tipp. „Wie baue ich ein Programm?“ erklärt Zustände, Regeln und die Bedienung der Tabelle oder des Graphen. Nach einem fehlgeschlagenen Test kommt „Warum klappt es nicht?“ dazu, bei einem Fehler im Programm „Erkläre den Fehler“.
- **Aktionen nach und nach:** Im ersten Level gibt es nur „Vorwärts“ und „Blüte aufheben“, im zweiten kommt „Blüte ablegen“ dazu, im dritten das Drehen. Die Einführungen erklären jeden neuen Knopf mit Bild, und in kleinen Gärten kann man ihn gleich ausprobieren.
- **Lernbuch und Buch-Stationen:** Jede Einführung ist eine Buch-Station auf der Pfadkarte, direkt vor ihrem Level. Wer sie überspringen will, klickt die Level-Station an. Der Menüpunkt „Lernbuch“ zeigt alle Einführungen zum Nachlesen, jede mit ihren Aufgaben und deren Stand. Sind alle Pflicht-Aufgaben einer Einführung geschafft, wird sie golden, auf der Karte wie im Lernbuch. Knobel-Level zählen dafür nicht.
- **Nochmal allein versuchen:** Hat ein Kind ein Level mit viel Hilfe gelöst (Vorführung oder „Ich komme gar nicht weiter“ mehr als einmal, oder alle Tipps), schlägt die App vor, es noch einmal allein zu versuchen. Das Programm wird dann geleert, das Level bleibt geschafft.
- **Einführung:** Bringt ein Level neue Begriffe oder Bedienelemente mit, öffnet die Pfadkarte beim ersten Mal eine Einführungsseite. Sie erklärt das Neue, und Beispiele darauf kann man ausprobieren, ohne das eigene Programm zu verändern. Kleine Aufgaben „Probier es aus“ melden „Geschafft!“, sobald sie erledigt sind. Am Ende wählt man: erst die Vorführung, Schritt für Schritt mit Anleitung oder gleich selbst probieren (die ersten beiden nur in Leveln mit Anleitung). „Einführung noch einmal ansehen“ in der Aufgabe führt zurück.
- **Level neu beginnen:** Der Knopf im Kopf jedes Levels setzt nach Rückfrage nur dieses Level zurück: Programm, Ergebnisse, aufgedeckte Tipps, die Hilfe und den Fortschritt des Levels.
- **Akzeptoren (Kapitel 8 und 9):** Statt Testwelten gibt es **Beispielwörter** mit dem erwarteten Urteil („soll: Ja“). Die **Wortleiste** über dem Beet zeigt, welches Zeichen der Panda gerade liest. In der Tabelle hat jeder Zustand eine Karte mit einem Feld je Zeichen und einem fürs Wortende; die Felder brechen je nach Breite um, sodass man nie seitlich scrollen muss. Die **Hilfestufe** des Levels bestimmt, was zu sehen ist:
  1. Alles sichtbar: „vorwärts“ an jeder Regel, „Ende: Ja / Nein“ in jedem Zustand
  2. „vorwärts“ fällt weg
  3. Ja-Zustände mit doppeltem Rand statt „Ende: Ja“
  4. fehlende Regeln bedeuten still Nein

  **„Mehr Hilfe anzeigen“** blendet die früheren Hilfen wieder ein. **„Fangzustand ergänzen“** füllt alle fehlenden Regeln mit einer Falle. **„Eigenes Wort testen“** probiert Wörter bis 40 Zeichen aus, auch auf der Suche nach Gegenbeispielen. Alle Beispielwörter richtig zu beurteilen heißt noch nicht, dass die ganze Sprache erkannt ist.
- Es gibt bewusst **keine Punkte, Sterne, Zeiten oder Ranglisten**. Ein geschafftes Level wird gefeiert und auf dem Weg abgehakt.

## Sandbox
In der **Sandbox** gestalten Kinder eigene Welten (Panda, Felsen, Bonsai, rosa und weiße Blüten; 3 × 3 bis 20 × 20 Felder) und probieren Programme frei aus, auch mit „Panda direkt steuern“. Mit **„Neuer Akzeptor mit Wort“** entsteht stattdessen ein Akzeptor: Man legt ein Wort, wählt die Zeichen (Blüte oder rosa und weiß) und die Hilfestufe. Die Hilfestufe lässt sich jederzeit umstellen; der Automat bleibt dabei erhalten. Projekte lassen sich unter **Projekte** speichern, umbenennen, exportieren und frühere Versionen wiederherstellen.

## Eigene Level erstellen
Unter **Level erstellen** entstehen eigene Aufgaben, ohne Anmeldung:
- **Titel, Satz des Pandas, Aufgabentext und Tipps.** Der Aufgabentext sollte genau sagen, was in allen Testwelten gilt.
- **Lösungsweg:** „Programm schreiben“, „Panda direkt steuern“ (Schwierigkeit 0) oder „Sprache erkennen (Akzeptor)“. Ein Akzeptor-Level hat statt Testwelten **Beispielwörter**: Zeichen, Hilfestufe und für jedes Wort „soll: Ja“ oder „soll: Nein“. „Fehlende Wörter ergänzen“ legt alle Wörter bis zu einer Länge an.
- **Testwelten** mit **Zielen**, zum Beispiel „Keine Blüte übrig“ oder „Panda auf Feld (3 | 5)“, und einem Schrittlimit. Am besten mehrere Testwelten, damit nur allgemeine Lösungen bestehen.
- **„Ausprobieren“** öffnet das Level im Lernmodus. Wer es löst, kann die Lösung als **Referenzlösung** übernehmen. Dann gilt das Level als „lösbar bestätigt“.
- Eingebaute Level sind schreibgeschützt; **„Als eigenes Level kopieren“** erzeugt eine bearbeitbare Kopie.

## Teilen in der Klasse
- **Level exportieren** erzeugt eine Datei `name.pglevel.json`, **Levelpaket exportieren** mehrere Level in einer Datei. Lernstände sind darin nie enthalten.
- Die Kinder importieren die Datei unter Level erstellen → **„Level oder Paket importieren“**. Vor dem Import zeigt eine Übersicht jeden Eintrag. Vorhandenes wird nie still überschrieben.

## Profile und Neustart
- **Profile:** Lernen mehrere Kinder am selben Gerät, legt jedes unter **Einstellungen und Hilfe → Profile** ein eigenes Profil an. Jedes Profil hat seinen eigenen Lernpfad, eigene Programme, Projekte und Level. Gewechselt wird dort oder über „Profil: … – wechseln“ oben im Kopf; die App lädt dann kurz neu. Profile haben **kein Passwort** – jede Person am Gerät kann jedes Profil öffnen.
- Ein Backup sichert nur das gerade aktive Profil.
- **Lernpfad zurücksetzen** (ebenfalls in den Einstellungen) fängt im aktiven Profil von vorn an: Fortschritt und Programme der Level werden gelöscht, die Einführung erscheint wieder. Sandbox-Projekte und eigene Level bleiben. Vorher fragt die App nach; wer den alten Stand behalten möchte, sichert ihn mit einem Backup.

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
