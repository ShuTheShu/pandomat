# Visuelle Regression – verbindliche Fälle

1. Vier Panda-Richtungen bei identischem Zellmaßstab, insbesondere **Süden mit Augen**.
2. Blüten-Sprite relativ zum Raster mit **identischer renderseitiger Größe** in folgenden Kontexten: einzeln, unter Panda, unter Bonsai, Aufnahme, Ablage.
3. Aufnahme/Abgabe klar unterscheidbare Animationen; logisch Panda und Blüte auf gleicher Koordinate.
4. Bonsai im Kübel, kein großer Strauch/Blumenbusch; ein Feld, nicht größer als Spielfigur x2.
5. Felsen bleibt innerhalb eines Feldes; Zoom 8×8/12×12/20×20 auf Desktop/Tablet/Phone.
6. Torus-Randübertritt visuell verständlich, kein falscher Eindruck einer unüberwindbaren Gartenmauer.
7. Grafischer Mealy-Editor mit mindestens drei Zuständen/Selbstschleife/Start/Stop und aktiver Kante.
8. Tabelleneditor mit null, einem und fünf ausgewählten Sensoren.
9. Offline-Modus/Fehlerstatus/Pause/Stop nicht ausschließlich durch Farben vermittelt.
10. Android-Emulator: Geräteorientierung, Safe Area, Panning/Zooming und Touch-Flächen.

**Umsetzungsstand (M3, ADR-029):** Fälle 1, 2, 4, 5 und 6 sind in `e2e/visual.spec.ts` umgesetzt (Render-Labor `render-lab.html`, nur mit `PANDA_RENDER_LAB=1` gebaut; Baselines in `e2e/visual.spec.ts-snapshots/`). Fall 3 folgt mit der Simulationsanzeige (M4), Fälle 7–9 mit Editor/Debugger (M4), Fall 10 mit Android (M7). Baselines aktualisieren nur nach Sichtprüfung: `pnpm exec playwright test e2e/visual.spec.ts --update-snapshots`.

Tests mit Playwright-Snapshots erstellen; Bildern möglichst semantische Metadaten-Prüfungen für Größenkonstanz ergänzen. Referenztafeln sind keine pixelperfekten Golden-Screenshots.
