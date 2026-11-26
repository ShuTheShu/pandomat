# ADR-038: Mausrad, Debugger-Leiste, Gartenweg und Programmhilfe

**Status:** Accepted (26.11.2026; Rückmeldungen des Projektinhabers zu `1.0.0-rc.1`, Umsetzungsdetails vom Coding-Agenten; ergänzt ADR-029, ADR-030 und ADR-035)  
**Gültig für:** Panda Garden v1

## Kontext

Rückmeldungen des Projektinhabers vom 26.11.2026:

- **Mausrad:** Steht die Maus über der Welt oder dem Zustandsdiagramm, zoomt das Mausrad, statt die Seite zu scrollen. Das ist verwirrend.
- **Debugger:** Er steht ganz unten auf der Seite. Er muss bedienbar sein, während Welt und Automat sichtbar sind, ohne zu scrollen.
- **Lernpfad:** Der „Pfad“ könnte optisch ansprechender sein. Gemeint ist der Lernpfad als Gartenkarte; die Pfotenspur in der Welt heißt in der App „Pfotenspur“.
- **Hilfe:** Die Oberfläche braucht mehr Erklärung. Wie und warum man Zustände und Regeln hinzufügt, ist nicht offensichtlich.

Details hat der Projektinhaber dem Coding-Agenten überlassen.

## Entscheidung

### Mausrad scrollt, Strg + Mausrad zoomt

- **Welt:** Ein einfaches Mausrad scrollt die Seite. Gezoomt wird mit gedrückter Strg-Taste (⌘) und Mausrad, mit Zwei-Finger-Pinch (der Browser meldet ihn als Rad mit `ctrlKey`) oder mit den Lupen-Schaltflächen.
- **Zustandsdiagramm:** Gleiche Regel. Technisch: `zoomOnScroll={false}`, `preventScrolling={false}` und `zoomActivationKeyCode` Strg/⌘. Pinch und die Zoom-Steuerung bleiben.
- **Hinweis:** Ein einfaches Mausrad über Welt oder Diagramm blendet kurz ein: „Zum Zoomen Strg (⌘) gedrückt halten …“. Das kennen viele aus Kartenanwendungen. Der Hinweis ist rein visuell; der zugängliche Weg zum Zoomen sind die Schaltflächen.

### Debugger als Leiste am unteren Rand

- **Breite Bildschirme (ab 1024 px, Sandbox und Level):**
  - Der Debugger ist eine **kompakte Leiste**, die am unteren Bildschirmrand haftet (`position: sticky`). Sie enthält Steuerung, Status, Schritt, Zustand, letzte Regel, Sensorwerte, Aktion, Verlauf und in der Sandbox Tempo und Schrittlimit.
  - Die **Programmspalte** rechts haftet oben und scrollt bei Bedarf in sich. Ihre Höhe lässt Platz für die Leiste, die ihre Höhe als `--dock-height` veröffentlicht.
  - Welt links, Programm rechts und Debugger unten sind damit gleichzeitig sichtbar.
  - Beim Einzelschritt scrollt nur die Programmspalte zur gerade benutzten Regel, nie die Seite.
- **Schmale Bildschirme:**
  - Die Ansicht „Debugger“ zeigt eine kleinere Welt, darunter die Leiste und darunter die Übergangstabelle desselben Programms.
  - Beim Wechsel der Ansicht beginnt die Seite oben. Sonst landeten Bedienelemente nach dem Wechsel aus einer langen Ansicht unter den haftenden Reitern.
- **WCAG 2.4.11 (Fokus nicht verdeckt):** `scroll-padding-bottom: var(--dock-height)` sorgt dafür, dass die Leiste nie ein fokussiertes oder angesprungenes Element verdeckt.

### Lernpfad als Gartenweg

Die Karte wird weiter vollständig aus `learn-path.json` berechnet, ohne gezeichnete Einzelgrafiken (ADR-035):

- **Weg:** Kiesweg mit Rand und Trittsteinen. Gegangene Abschnitte, also solche, deren Startstation abgeschlossen ist, werden grün mit Blütensteinen. Knobel-Abzweigungen sind schmale Trampelpfade.
- **Stationen:** runde Trittsteine; abgeschlossene Stationen sind moosgrün mit Haken.
- **Titel:** stehen auf einem hellen Schild, damit der Weg sie nicht kreuzt.
- **Nächste Station:** Dort wartet der Panda.
- **Deko:** Rasen-Hintergrund. Pflanzen (Busch, Blume, Bambus) stehen deterministisch nur auf freien Feldern der Seitenspur. Sie sind `aria-hidden`; die Semantik bleibt eine geordnete Liste von Links.

### Hilfe zum Programmieren

- Über Tabelle und Graph steht ein aufklappbarer Bereich **„Hilfe: So baust du ein Programm“** (seit ADR-044 darunter, nur beim ersten Mal offen, mit X). Er erklärt:
  - **Zustand:** was er ist und wann man einen neuen braucht (sich etwas merken; mehrere Aktionen nacheinander, PD-011).
  - **Regel:** als Satz „Wenn … dann … weiter mit …“ mit farbigem Beispiel, und wann man eine neue Regel braucht (jede Lage, die die gewählten Sensoren unterscheiden).
  - **Schritte:** für die Tabelle bzw. den Graphen, mit Verweis auf das Lexikon.
- Der Bereich ist geöffnet, solange das Programm beim Öffnen noch keine Regel hat. Danach bleibt er zugeklappt und klappt nie von selbst zu, während jemand liest.
- Kontext-Texte direkt in der Tabelle:
  - Lesehilfe über jeder Regeltabelle
  - erklärender Leertext bei fehlenden Regeln
  - Hinweis zur Sensorwahl
  - Tooltip an „Zustand hinzufügen“

## Alternativen

- **Zoom nur über Schaltflächen:** verworfen. Pinch und Strg + Rad sind gelernte Gesten.
- **Debugger als schwebendes Fenster:** verworfen. Es verdeckt Welt oder Programm, ist mit Tastatur und Screenreader schwerer bedienbar und auf Tablets unpraktisch.
- **Feste Drei-Spalten-Ansicht mit Höhe 100 vh:** verworfen. Aufgabe, Tipps und Ergebnis brauchen auf Lernseiten variable Höhe; die haftende Leiste mit haftender Programmspalte kommt ohne starres Layout aus.
- **Lernpfad mit gezeichneter Hintergrundgrafik:** verworfen wegen ADR-035, denn Level sollen ohne Grafikarbeit hinzukommen.
- **Hilfe als geführte Tour (Popover-Kette):** zurückgestellt. Der geführte Einstieg (PD-009) gibt es schon; eine ständig erreichbare Erklärung am Ort der Bearbeitung hilft auch später.

## Konsequenzen

- Neue Module:
  - `src/ui/wheel-hint.tsx`
  - `src/ui/useScrollTopOnViewChange.ts`
  - `src/ui/program/ProgramHelp.tsx`
- `DebuggerPanel` hat die Option `dock`.
- `SimulationWorldPane` hat die Option `foldDetails`.
- `path-layout` liefert Enden der Wegstücke und Deko-Plätze.
- Neue i18n-Bereiche `ui` und `help`.
- Visuelle Baselines des Lernpfads und des Zustandsdiagramms ändern sich.

## Test-/Compliance-Nachweis

- **E2E:**
  - Mausrad scrollt und zeigt den Hinweis, Strg + Rad zoomt (Welt).
  - Mausrad über dem Graphen zoomt nicht.
  - Breite Bildschirme: Welt, Leiste und benutzte Regel bleiben beim Einzelschritt ohne Scrollen sichtbar, und die Leiste verdeckt die Welt nicht.
- **axe:** auf allen Viewports.
- **Unit:**
  - `path-layout.test.tsx` (Wegenden, Deko nur auf freien Feldern)
  - `TransitionTable.test.tsx` (Hilfe, Aktionsauswahl, Aufteilen)

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
