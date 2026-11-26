# ADR-039: Automatisches Layout des Zustandsdiagramms

**Status:** Accepted (26.11.2026; Rückmeldung des Projektinhabers, Umsetzungsdetails vom Coding-Agenten; ergänzt ADR-022 und ADR-034)  
**Gültig für:** Panda Garden v1

## Kontext

Der Projektinhaber hat zwei Bildschirmfotos geschickt: Ohne gespeicherte Positionen standen „Zustand 1“, „Drehen“ und „Stopp“ nebeneinander in einer Reihe. Die Kante „Zustand 1 → Stopp“ lief dadurch mitten durch „Drehen“. Von Hand ließ sich das korrigieren. Der Wunsch: Das soll automatisch besser werden.

Ursachen:

1. Ohne gespeicherte Positionen legte der Editor ein festes Raster an (drei Knoten je Zeile, „Stopp“ am Ende). Die Regeln spielten dabei keine Rolle.
2. Kanten verlaufen als leichte Kurven zwischen den Knotenmitten und wichen anderen Zuständen nicht aus.

## Entscheidung

- **Automatisches Layout** (`src/state/graph-layout.ts`, ohne Bibliothek, deterministisch):
  - Die Schicht eines Knotens ist die kleinste Zahl von Regeln vom Startzustand bis zu ihm (Breitensuche). Vorwärtsregeln überspringen deshalb nie eine Schicht und laufen nicht durch einen Zustand dazwischen.
  - „Stopp“ steht direkt hinter seinem ersten Vorgänger, unten in dessen Schicht.
  - Vom Start nicht erreichbare Zustände bekommen eigene Schichten danach.
  - Innerhalb einer Schicht ordnet der Schwerpunkt der Vorgänger die Knoten, damit eine Kette in einer Linie bleibt.
  - Abstände: 480 px zwischen Schichten (Platz für eine Kantenbeschriftung), 300 px zwischen Zeilen.
- **Wann es gilt:**
  - Solange keine Position gespeichert ist, ordnet sich das Diagramm nach jeder Änderung selbst; gespeichert wird dabei nichts.
  - Beim ersten Verschieben eines Knotens werden alle gerade gezeigten Positionen übernommen. So springt kein anderer Knoten.
  - Danach kommen neue Zustände neben einen platzierten Nachbarn auf den nächsten freien Platz: rechts vom Vorgänger, links vom Nachfolger, sonst rechts vom Diagramm.
- **„Automatisch anordnen“** in der Graph-Ansicht verwirft die gespeicherten Positionen und kehrt zum automatischen Layout zurück. Das ist rückgängig zu machen. Die Schaltfläche ist gesperrt, solange das Diagramm schon automatisch angeordnet ist.
- **Kanten weichen aus:** Würde eine Kante oder ihre Beschriftung einen anderen Zustand berühren, biegt sie sich in Schritten von 70 px weiter nach außen. Dabei probiert sie zuerst die Seite, die von ihren Nachbarspuren wegführt, mit höchstens fünf Versuchen je Seite. Kanten ohne Hindernis bleiben unverändert.
- Beim Aufteilen von Regeln (ADR-037) bleibt ein automatisch angeordnetes Diagramm automatisch. Ein von Hand gestaltetes Diagramm bekommt die Hilfszustände neben ihren Nachbarn.

## Alternativen

- **Layout-Bibliothek (dagre, ELK):** Verworfen. Sie bringt eine neue Abhängigkeit mit Lizenzprüfung (ADR-027) und deutlich mehr Bundle-Größe, obwohl die Diagramme höchstens 50 Zustände haben.
- **Immer automatisch, ohne gespeicherte Positionen:** Verworfen, weil das Kindern die Möglichkeit nimmt, ihr Diagramm selbst zu ordnen.
- **Echte Kantenführung um Hindernisse (Polylinien):** Verworfen. Sie ist für kindgerechte, ruhige Kurven unnötig komplex; das Ausbiegen löst die beobachteten Fälle.

## Konsequenzen

- Projekte ohne gespeicherte Positionen sehen nach dem Update anders aus, und zwar besser. Gespeicherte Positionen bleiben unverändert.
- Neuer Store-Befehl `arrange` und Hilfsfunktion `isAutoLayout`. `moveNode` übernimmt beim ersten Verschieben alle Positionen.
- Die visuelle Baseline des Zustandsdiagramms ändert sich.

## Test-/Compliance-Nachweis

- **`src/state/graph-layout.test.ts`:**
  - das Beispiel des Projektinhabers
  - Schichten nach kürzestem Weg
  - Kette in einer Linie
  - unerreichbare Zustände
  - freie Plätze für neue Zustände
- **`src/state/sandbox.test.ts`:** Übernahme aller Positionen beim ersten Verschieben, Platzierung neuer Zustände, „Automatisch anordnen“ mit Undo.
- **`src/ui/program/edge-geometry.test.tsx`:** Kante durch einen dritten Zustand biegt aus; ohne Hindernis bleibt sie gleich.
- **E2E:** „Automatisch anordnen“ nach dem Verschieben, Pixel-Baseline des Diagramms.

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
