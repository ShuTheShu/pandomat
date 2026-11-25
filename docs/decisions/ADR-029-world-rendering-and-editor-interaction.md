# ADR-029: Weltdarstellung und Bedienung des Welteditors

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Detailentscheidungen innerhalb von PD-001, PD-010, ADR-005, ADR-008, ADR-022, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
`visual-guidelines.md`, `requirements.md` §C und ADR-008 legen Regeln fest (Größen, Blüten-Overlay, Torus-Hinweis, Welteditor-Funktionen), lassen aber Details offen: Sprite-Format, konkrete Größen und Overlay-Anker, die Form der Torus-Erklärung, Verhalten beim Verkleinern, Bedeutung von „Reset“, Tastaturbedienung und die Erzeugung von Bild-Baselines.

## Entscheidung
- **Sprites:** handgeschriebene SVGs in `src/assets/sprites/` mit enger `viewBox`; PixiJS rastert sie mit 3-facher Auflösung. Westen = gespiegelte Ostansicht; alle Panda-Richtungen teilen eine `viewBox`.
- **Größen (Anteil der Zellkante T):** Panda 0,74 · Blüte 0,38 · Felsen 0,66 · Bonsai 0,80 – alle innerhalb des Styleguides, geprüft in `src/render/layout.test.ts`.
- **Layout:** reine Funktion `layoutWorld` (ohne PixiJS). Ebenenfolge: Felsen, Bonsais, freie Blüten, Panda, Overlay. Verdeckte Blüten liegen im Overlay vor ihrem Objekt, in **unveränderter Größe**: unter dem Panda unten rechts (0,74 T | 0,74 T), unter dem Bonsai am Topfrand unten links (0,25 T | 0,76 T).
- **Torus-Erklärung:** ein Randstreifen von einer Zelle Breite zeigt die gegenüberliegenden Felder blass (35 % Deckkraft), dazu eine gestrichelte grüne Linie statt einer Mauer und ein Hinweistext im Editor. Klicks in den Randstreifen bewirken nichts.
- **Rendering:** nur bei Änderungen (kein Dauer-Ticker); Kamera mit Zoom 0,05–4, Mausrad und Zwei-Finger-Geste zoomen, Werkzeug „Verschieben“, mittlere Maustaste und zwei Finger verschieben; „Gesamtansicht“ zeigt Welt und Randstreifen.
- **Welteditor:**
  - Neue Welten sind 8 × 8 groß; der Panda steht in der Mitte und blickt nach Süden.
  - Eine Ziehgeste ist **ein** Undo-Schritt (Mehrfachplatzierung).
  - Abgelehnte Bearbeitungen zeigen die Diagnose und ändern nichts.
  - Beim Verkleinern werden Objekte außerhalb der neuen Größe entfernt. Ein Panda außerhalb wird auf die nächste Zelle innerhalb gesetzt; ein Felsen oder Bonsai dort wird entfernt. Der Dialog zeigt diese Folgen vorher an.
- **„Reset“ (requirements §C)** wird in v1 durch „Neue Welt …“ plus Rückgängig erfüllt. Ein Zurücksetzen auf einen *gespeicherten* Stand folgt mit der Persistenz (M6).
- **Tastatur und Textalternative (PD-010):**
  - Die Spielwelt ist fokussierbar. Pfeiltasten bewegen die Markierung (mit Torus-Umlauf), Eingabe oder Leertaste wenden das Werkzeug an, `+`, `-` und `0` zoomen, Strg+Z und Strg+Y machen rückgängig bzw. wiederholen.
  - Eine Live-Region beschreibt das markierte Feld; eine vollständige Objektliste steht neben der Welt.
  - Auf Telefonen sind die Werkzeuge Symbol-Schaltflächen, deren Namen für Screenreader und als Tooltip erhalten bleiben.
- **Visuelle Regression:**
  - Eine reine Testseite `render-lab.html` wird nur mit `PANDA_RENDER_LAB=1` gebaut und ist nie Teil des ausgelieferten Builds.
  - Pixel-Baselines: Fixture-Welten nur in Chromium Desktop, Editor-Screenshots in Chromium Desktop, Tablet und Telefon.
  - Baselines sind plattformspezifisch (Dateinamen mit `win32`); eine CI unter Linux braucht eigene Baselines (M7).
  - Zusätzlich prüft der Test die tatsächlich gezeichneten Sprite-Größen (Blüte gleich groß in allen Kontexten, Panda in allen Richtungen gleich groß).
- **Nicht in M3:** Animationen für Bewegen, Aufheben und Ablegen gehören zur Simulationsanzeige (M4, visuelle Regression Fall 3). Dekorationen werden validiert, aber noch nicht gezeichnet, weil es noch keinen Katalog der Dekorationsarten gibt; Gestaltung und Bearbeitung folgen spätestens mit der Grafik-Politur (M6).

## Alternativen
- PNG-Sprites oder ein Sprite-Atlas: weniger scharf beim Zoomen, schwerer zu prüfen.
- Pixi-Graphics im Code: kein eigenständiges, prüfbares Asset.
- Pfeil-Markierungen am Rand statt Randstreifen: erklären weniger anschaulich, *was* hinter dem Rand liegt.
- Verkleinern ablehnen, solange Objekte außerhalb liegen: zwingt zu mühsamem Aufräumen ohne Mehrwert.

## Konsequenzen
- PixiJS (WebGL) wird erst mit dem Welteditor geladen (Code-Splitting).
- Neue Sprites erfordern einen Eintrag in `src/render/sprites.ts`, `python tools/update_asset_manifest.py` und neue Baselines (`pnpm exec playwright test e2e/visual.spec.ts --update-snapshots` nach Sichtprüfung).

## Test-/Compliance-Nachweis
- Unit-Tests: Layout, Sprite-Metadaten, Editierbefehle (Property-Test), Store, Navigation.
- `e2e/world-editor.spec.ts` in allen sechs Projekten (Chromium, Firefox, WebKit; Desktop, Tablet, Telefon) inklusive axe.
- `e2e/visual.spec.ts` mit 13 Baselines.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
