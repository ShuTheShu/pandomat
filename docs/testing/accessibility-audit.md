# Barrierefreiheits-Audit (PD-010) – Stand M6, 26.11.2026

Ziel nach PD-010: WCAG 2.2 Stufe AA für alle Bedienabläufe. Dieses Dokument hält fest, was **tatsächlich geprüft** ist und was noch fehlt.

## Automatisierte Prüfung (axe-core 4.14.1 in Playwright)

Regelsätze `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`; Abbruch bei `serious` oder `critical`. Dazu prüft jeder dieser Tests, dass die Seite nicht waagerecht überläuft.

| Ansicht | Test | Chromium (4 Viewports) | WebKit | Firefox |
|---|---|---|---|---|
| Startseite | `app-shell.spec.ts` | ✓ | ✓ | ✓ (gelegentlich Wiederholung, siehe unten) |
| Sandbox: Tabelle, Graph, Debugger | `program.spec.ts` | ✓ | ✓ | ✓ |
| Welteditor | `world-editor.spec.ts` | ✓ | ✓ | ✓ |
| Lernpfad | `levels.spec.ts` | ✓ | ✓ | ✓ (gelegentlich Wiederholung) |
| Levelseite (Ausgangszustand) | `levels.spec.ts` | ✓ | ✓ | ✓ |
| Levelseite mit Ergebnis | `levels.spec.ts` | ✓ | ✓ | – ausgelassen (Werkzeugabsturz, Entscheidung des Projektinhabers, siehe unten) |
| Leveleditor | `levels.spec.ts` | ✓ | ✓ | ✓ |
| Projekte | `persistence.spec.ts` | ✓ | ✓ | ✓ |
| Einstellungen und Hilfe | `persistence.spec.ts` | ✓ | ✓ | ✓ |

Viewports nach PD-010: 1440 × 900, 1024 × 768, 768 × 1024, 360 × 800.

**Bekannte Werkzeuggrenze (Firefox):**
- In Playwrights Firefox-Build stürzt der Inhaltsprozess bei `axe.run` reproduzierbar ab, sobald in der App ein `<select>` fokussiert oder geändert wurde.
- Nachgewiesen: Der Absturz tritt auch ohne PixiJS und ohne Stylesheets auf, ebenso bei direktem `axe.run` statt AxeBuilder. Er tritt nicht auf bei einer statischen Kopie desselben DOM und nicht auf einer Minimalseite mit `<select>`.
- Der funktionale Ablauf derselben Seite besteht in Firefox; dieselbe axe-Prüfung besteht in Chromium und WebKit.
- **Entscheidung des Projektinhabers (26.11.2026):** Der Test „Levelseite mit Ergebnis“ wird in Firefox mit Begründung ausgelassen (`test.skip` mit Verweis hierher). Für die übrigen Firefox-Läufe bleiben die Regeln `nested-interactive` und `aria-allowed-attr` abgeschaltet, deren Absturz einzeln nachgewiesen ist; beide prüfen Chromium und WebKit weiter.
- Unter Last kommen seltene Abstürze bei anderen axe-Läufen hinzu. Dagegen helfen ein Firefox-Worker und eine Wiederholung; wiederholte Tests erscheinen im Bericht als „flaky“.

## Tastatur und Fokus (automatisiert)
- **Gate 5 nur mit Tastatur** (`e2e/keyboard-only.spec.ts`, M7): Level im Lernpfad laden, Programm in der Tabelle schreiben, Welt testen, im Debugger Einzelschritt vor und zurück, alle Welten testen. Der Fokus wandert dabei nur mit Tab, ausgelöst wird mit Enter/Leertaste, Auswahlfelder per Buchstabe. Das läuft in den vier Chromium-Projekten (Desktop, Tablet quer und hoch, Telefon). Firefox und WebKit sind ausgenommen, weil geschlossene Auswahlfelder dort in den Playwright-Builds anders auf Buchstaben reagieren.
- Welteditor vollständig per Tastatur: Cursor, Setzen, Ablehnung, Undo/Redo (`world-editor.spec.ts`).
- Programm vollständig über die Übergangstabelle; der Graph darf Zeiger voraussetzen (PD-010).
- Testwelt-Reiter nach dem WAI-ARIA-Reitermuster: Pfeiltasten wechseln Auswahl und Fokus (`levels.spec.ts`).
- Fokus nicht verdeckt (WCAG 2.4.11): Unter fixierten Reitern hält `scroll-padding-top` angesteuerte Elemente sichtbar; vorher verdeckten die Reiter die Werkzeugleiste auf Telefonen.
- Sichtbare Fokusrahmen (3 px `--color-focus`) für alle Knöpfe, Reiter, Dateiauswahl und Datei-Knöpfe.

## Weitere Kriterien
- **Textalternative der Welt:** Objektliste mit Koordinaten und Pandastatus; auf der Levelseite unter „Objekte in dieser Welt“ aufklappbar.
- **Status nicht nur über Farbe:** Ergebnisse haben Symbol, Titel und Text; Reiter haben ✓/✗/○ und einen Text für Screenreader; Fehler und Warnungen haben Abzeichen mit Symbol.
- **Live-Regionen:** Speicherstatus, Ergebnisbanner, Importergebnis und Tipps werden angesagt (`role="status"` bzw. `aria-live`).
- **Bewegung:** `prefers-reduced-motion` und der Schalter „Bewegung reduzieren“ in den Einstellungen schalten Schritt-, Freude- und Einblendanimationen ab (E2E: Schalter wirkt und übersteht ein Neuladen).
- **Touch-Ziele:** Bedienelemente sind mindestens 44 × 44 CSS-Pixel groß (`--touch-target`). Ausnahme sind die Kantenbeschriftungen im Graphen, der Zeiger voraussetzen darf.
- **Kontrast:** Die Farbtokens (`tokens.css`) erfüllen AA; axe prüft den Kontrast jeder getesteten Ansicht.
- **Keine Layoutsprünge:** Der Speicherstatus hat eine feste Höhe, weil ein Textwechsel auf Telefonen die Seite verschob.

## Noch nicht durchgeführt (offen)
- **Manuelle Prüfung mit Screenreader** (NVDA oder vergleichbar): nicht durchgeführt. In dieser Umgebung steht kein Screenreader zur Verfügung.
- **TalkBack-Smoke im Android-Emulator:** entfällt bis M8 (Android vom Projektinhaber verschoben).
- **Manueller Durchgang nur mit Tastatur** über alle Seiten durch einen Menschen: nicht durchgeführt; abgedeckt sind nur die automatisierten Tastaturabläufe oben.
- **Firefox:** axe auf der Levelseite nach Bedienung von Auswahlfeldern (Werkzeuggrenze oben, bewusst ausgelassen). Erneut prüfen, sobald Playwright oder axe-core aktualisiert wird.
