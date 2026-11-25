# Designreferenzen – Prioritäten

Dieses Verzeichnis enthält **visuelle Inspirationsbilder**, keine implementierbaren Sprite-Sheets, keine präzisen UI-Spezifikationen und keinen Ersatz für die formale Spiellogik. Die Referenzen wurden in der bisherigen Projektkonversation generiert. Historische Fassungen befinden sich unter `references/archive/` und dürfen weder Funktionalität noch Proportionen vorgeben.

## Aktuelle Referenzen (abnehmende Verbindlichkeit)

1. `01-current-bonsai-styleguide.png` – aktueller Bonsai im Kübel und Grundatmosphäre.
2. `02-20x20-board-reference.png` – Lesbarkeit einer 20×20-Welt und Pan/Zoom-Anforderungen.
3. `03-desktop-mealy-editor-reference.png` – gewünschte **Mealy-Graph+Tabellen+Welt+Debugger**-Komposition.
4. `04-desktop-tablet-mobile-reference.png` – responsive Ausprägungen (Details sind illustrative Mockups).
5. `05-objects-and-terrain-reference.png` – Terrain-/Objektstimmung.
6. `contact-sheet.png` – Miniaturübersicht der fünf aktuellen Tafeln.

## Was keinesfalls direkt aus Bildern abgeleitet wird

- Der **Süd-Panda hat Augen** und ist wie die drei anderen Richtungen erkennbar.
- Eine einzelne Blüte ist in jedem Render-/Animationszustand **gleich groß**. Sie ist deutlich kleiner als der Panda; die Bilder enthalten teilweise fehlerhafte Proportionen.
- Aufheben/Ablegen sind verschiedene Aktionen mit verständlicher visueller Differenz. Panda steht **logisch** auf dem Blütenfeld, nicht daneben.
- Eine Blüte kann sich unter Panda oder **Bonsai im Kübel** befinden und wird **nie blockierend**. Sie bleibt im Weltzustand auch beim Bonsai-Schieben erhalten. Darstellung durch Offset/Overlay ohne Größenänderung.
- Ein Felsen soll in einer Rasterzelle Platz finden.
- Bilder mit Blockly-Blöcken aus älteren Versionen: nur historische Studien; v1 verwendet Mealy-Automaten.
- Bilder dürfen nicht den Torus durch eine implizite physische Gartenmauer ersetzen; Randübergang im UI explizit kenntlich machen.
- Dekorationen außerhalb des Spielfelds beeinflussen niemals die Spielphysik.

Die **verbindlichen Größen-/Sichtbarkeitsregeln** stehen in `visual-guidelines.md`. Bilder werden **nicht 1:1 per Crop als Assets** verwendet. Produktionsgrafiken müssen als eigene konsistente Sprite-/Vector-Dateien erstellt werden; jede Datei bekommt einen Eintrag im Asset-Manifest.
