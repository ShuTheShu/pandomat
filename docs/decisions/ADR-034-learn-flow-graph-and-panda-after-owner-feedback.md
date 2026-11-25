# ADR-034: Lernablauf, Zustandsdiagramm und Panda nach den Rückmeldungen zu M5

**Status:** Accepted (25.11.2026; Rückmeldungen und Entscheidung des Projektinhabers vom 25.11.2026, Umsetzungsdetails vom Coding-Agenten; ergänzt ADR-030 und ADR-031, löst deren genannte Details ab)  
**Gültig für:** Panda Garden v1

## Kontext
Der Projektinhaber hat M5 ausprobiert und zurückgemeldet:

1. Hinweise sahen wie normaler Text aus.
2. „Bestanden“ war zu unauffällig.
3. Die Testweltauswahl nahm so viel Platz ein, dass die Welt erst nach dem Scrollen sichtbar war.
4. Zuerst soll die aktuelle Welt getestet werden; „Alle Welten testen“ erst danach.
5. Der Panda braucht Animationen und könnte niedlicher sein.
6. Tests sollen animiert ablaufen.
7. Das Tempo soll einstellbar sein.
8. Die Kantenbeschriftungen im Graphen überschneiden sich.

Außerdem:

- Aufgabentexte sollen ausführlicher sein und nennen, was in allen Welten gilt.
- Die genauen Ziele sollen nur bei Misserfolg erscheinen.
- Android wird nach hinten verschoben (neuer Meilenstein M8).
- Die Referenzbilder hat der Projektinhaber selbst erzeugt; sie dürfen verwendet werden.

## Entscheidung
- **Lernablauf:**
  - Die Welt der gewählten Testwelt steht direkt unter der Aufgabe. Testwelten sind kompakte Reiter nach WAI-ARIA (Pfeiltasten) mit Statussymbol: ✓ bestanden, ✗ nicht bestanden, ○ offen.
  - „‹Welt› testen“ setzt den Debugger zurück und spielt den Lauf im gewählten Tempo ab, mit Pause, Fortsetzen, Stopp und Tempowechsel während des Laufs.
  - Jeder Lauf, der normal, mit Fehler oder am Schrittlimit endet, gilt als Ergebnis seiner Welt. Die Simulation ist deterministisch, daher gleicht das Ergebnis dem kopflosen Test. Ein manueller Stopp und ein veralteter Lauf zählen nicht.
  - „Alle Welten testen“ ist gesperrt, bis die gewählte Welt mit dem aktuellen Programm bestanden ist; ein Hinweis nennt den Grund.
  - Bestehen alle Pflichtwelten nacheinander mit demselben Programm, ist das Level ebenfalls abgeschlossen (gleichwertig zu „Alle Welten testen“).
  - Das Ergebnis erscheint als großes Banner mit Symbol, Titel und Text, nach der Animation des letzten Schritts. Verfehlte Ziele stehen nur bei Misserfolg da, zusammen mit „‹Welt› debuggen“ (setzt zurück).
  - Ein Abschluss-Panel führt zum nächsten Level.
  - Hinweise sind ein Knopf „Tipp anzeigen (n Tipps verfügbar)“ und erscheinen als nummerierte Hinweiskästen.
  - Auf schmalen Geräten zeigt „Aufgabe“ auch die Welt; der Reiter „Welt“ entfällt.
  - Kopfzeile, Navigation (auf Telefonen eine waagerecht scrollbare Zeile) und Level-Kopf sind kompakt.
  - Unter fixierten Reitern sorgt `scroll-padding-top` dafür, dass fokussierte Elemente nicht verdeckt werden (WCAG 2.4.11).
- **Aufgabentexte:**
  - Sie nennen Anordnung, das, was sich zwischen den Welten unterscheidet, und den hilfreichen Sensor.
  - Jede Ortsangabe wird in `tests/golden/level-descriptions.test.ts` gegen alle Testwelten geprüft.
  - Texte sind keine Erfolgsregel; die Revision bleibt gleich (PD-004).
- **Zustandsdiagramm:**
  - Kanten laufen „schwebend“ von Knotenrand zu Knotenrand statt von festen Anschlüssen; die Anschlüsse bleiben zum Ziehen neuer Regeln.
  - Alle Kanten eines Zustandspaars bilden unabhängig von der Richtung eine Gruppe auf getrennten, zentrierten Spuren. Der Spurabstand ist die Ausdehnung der Beschriftung entlang der Normalen.
  - Selbstschleifen werden über dem Zustand gestapelt.
  - Das Standardraster wird 400 × 260 statt 320 × 220 (löst dieses Detail aus ADR-030 ab), damit eine Beschriftung zwischen benachbarte Zustände passt.
- **Panda:**
  - Neu gezeichnet in der Formensprache der Referenzbilder: runder großer Kopf, kleiner Körper, schräge Augenflecken mit Glanzpunkt, Wangen.
  - 3 Ansichten × 5 Posen (Ruhe, zwei Schritte, Bücken, Freude), erzeugt mit `tools/generate-panda-sprites.mjs` aus gemeinsamen Formen in einer gemeinsamen Box. Nur die Süd-Ansicht hat Augen.
  - Animationen als reine, getestete Funktion:
    - Laufen: Schrittwechsel, Hüpfer, Wiegen.
    - Schieben: gegen den Bonsai gelehnt, für West gespiegelt.
    - Aufheben/Ablegen: Bücken; die Blüte behält ihre Größe.
    - Drehen: kleiner Hüpfer.
  - Nach einem normalen Halt springt der Panda zweimal vor Freude. Bei reduzierter Bewegung entfällt das.
- **Prüfung von Pixelbildern:** Render-Labor- und Animationsbilder nutzen ein festes Budget von 60 Pixeln statt 1 % der Bildfläche, weil der alte Wert die neue Panda-Grafik nicht bemerkt hatte.

## Alternativen
- **Testwelten als Liste (M5-Stand):** verdeckte die Welt.
- **„Alle Welten testen“ immer frei:** widerspricht der Rückmeldung, schrittweise vorzugehen.
- **Kanten über React-Flow-Bézierkurven an festen Anschlüssen:** Überschneidungen bei gegenläufigen Kanten und lange Linien quer durch das Diagramm.
- **Panda-Frames aus den Referenzbildern ausschneiden:** Raster mit Größen- und Richtungswidersprüchen (`ASSET_PROVENANCE.md`); Vektorformen bleiben bei jedem Zoom scharf.

## Konsequenzen
- 15 Panda-Sprites statt 3; alle teilen Box und Metriken, Größen springen nicht.
- Ein gespeichertes Graph-Layout bleibt erhalten; nur Knoten ohne gespeicherte Position nutzen das neue Raster.

## Test-/Compliance-Nachweis
- Unit: `src/state/levels.test.ts` (Einzelwelt-Test, Sperre, Abschluss über Einzeltests, manueller Stopp), `src/ui/program/edge-geometry.test.tsx` (keine Überlappung bei jedem Winkel, Kanten am Knotenrand), `src/render/layout.test.ts` (Posen, Bewegungen, Freude), `tests/spec/sprites.test.ts` (gemeinsame Box, Augen nur im Süden), `tests/golden/level-descriptions.test.ts`.
- E2E: `e2e/levels.spec.ts` (Welt sofort sichtbar, Reiter mit Pfeiltasten, animierter Test mit Pause/Tempo/Stopp, Sperre, Ergebnisbanner, Tipps).
- Visuelle Regression: neue Baselines für Graph, Panda und Animationen.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
