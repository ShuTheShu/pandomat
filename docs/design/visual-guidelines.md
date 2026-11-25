# Verbindlicher visueller Styleguide – Panda Garden v1

## Leitstil

Soft Flat Cartoon mit warmen Storybook-Details (ca. 80/20). Heller geharkter Sand, Moos, gedämpftes Grün, Kirschblütenrosa, Keramik-Terrakotta und warme Creme-Flächen; dezente Schatten, klare Konturen, ruhige Flächen. Kein großer 3D-, Isometrie- oder Pixel-Art-Bruch in v1.

## Größen und Anker pro logischer Zelle

Bei logischer Zellkantenlänge `T` (z. B. intern 64 px, skalierbar):

| Objekt | Visuell vorgeschlagene Max-Breite | Anchor / Regel |
|---|---:|---|
| Panda | 0,65–0,78 × T | Im Zellzentrum, Körper vollständig lesbar |
| **Kirschblüte** | **0,34–0,42 × T** | **Unveränderliche Pixelgröße relativ zu T in jeder Phase** |
| Felsen | 0,60–0,72 × T | Pro Felsen genau eine Zelle, kein Überlauf |
| Bonsai im Kübel | 0,72–0,88 × T | Stamm + Keramikkübel, maximal eine Zelle als Kollisionsobjekt |

Die Skalen sind **normative Designziele**; der Agent darf bei kleinen Displays globalen Zoom ändern, aber nicht die Blüte nur während einer Aktion oder in einem Overlay anders skalieren. Das Blüten-Sprite muss in diesem Maßstab in allen vier relevanten Kontexten identisch sein: allein, unter dem Panda, unter dem Bonsai und bei Aufnahme/Ablage.

## Panda in 4 Blickrichtungen

- Norden: Rückenansicht ohne Gesichtsaugen; eindeutige Ausrichtung.
- Osten: Gesicht rechts, definierte Körperproportionen.
- Süden: Gesicht und **beide Augen sichtbar**; gegenüber Norden unverwechselbar.
- Westen: konsistent gespiegelte Ostansicht (ohne stilistische Sprünge).
- Bei Rotation immer gleich groß; keine Deformation und kein unerwarteter Richtungswechsel.

## Blüte / Aufnehmen / Ablegen

- Blüte immer **das gleiche Sprite mit derselben logischen Größe**. Keine Schrumpfanimation, keine winzige Kopie auf dem Boden, keine vergrößerte Blüte am Panda.
- Wenn der Panda auf einer Blüte steht, kann die Blüte als leicht versetztes Vordergrund-Overlay mit unveränderter Größe erscheinen; **fachliche Koordinate bleibt identisch**.
- Aufnehmen: Blüte bewegt sich in derselben Größe zum Panda und blendet anschließend aus (Sprite entfernt aus Core-Welt). Ablegen: Blüte erscheint am Körper und bewegt sich in derselben Größe an den Zellanker, bleibt im Core-Zustand dort.
- Bonsai + Blüte: das Blütensprite darf als unskaliertes Overlay am Topfrand sichtbar sein; darunterliegendes Logikobjekt bleibt auf derselben Koordinate. Beim Bonsai-Schieben bleibt die Blüte am Ursprungsfeld.
- Die Reihenfolge und Sichtbarkeit sind durch visuellen Regressionstest sicherzustellen.

## Welt, Rand und Zoom

- Bei 20×20 Feldern muss ein minimales Welt-Gesamtbild möglich sein, aber die **Detailansicht mit Zoom/Pan** dient der Interaktion.
- Raster im aktiven Editor lesbar, dekorative Texturen niemals wichtiger als Belegungen.
- Torus-Randübertritt visuell durch Teleport-/Wrap-Hinweis oder fließende Kantenüberblendung erklären; steinerne Randdekoration darf keine feste Mauer suggerieren.
- Die Außenwelt aus Kirschbäumen, Teichen, Brücken, Laternen ist reine Umgebung; im Raster selbst nur v1-Objekte.

## UI

- Sofort erkennbare Aktionen, Status- und Fehlertexte auch ohne Farbe.
- Touch-freundliche Bedienelemente, sichtbare Fokuszustände und Reduzierte-Bewegung-Modus.
- Desktop: Welt + Mealy-Automat + Tabelle + Debugger. Smartphone: Tabelle vorrangig; Graph separat.
- Möglichst Vektorgrafik für UI-Icons, selbst gezeichnete Sprites für Spielobjekte. Fremde Fonts nur nach Lizenzdokumentation verwenden.

## Design QA

Erzeuge Baseline-Screenshots für Panda in 4 Richtungen, alle Objekte, Blüte unter Panda/Bonsai, Aufnehmen/Ablegen ohne Skalierungsänderung, 8×8 und 20×20, Desktop/Tablet/Mobile, Graph mit Selbstkante, Tabelleneditor mit 0 und 5 Sensoren. Vergleiche Änderungen gegen Golden-Baselines und validiere Proportionen möglichst zusätzlich programmatisch über Sprite-Metadaten.
