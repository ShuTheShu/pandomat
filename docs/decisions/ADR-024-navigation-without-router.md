# ADR-024: Navigation ohne Router-Bibliothek

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Die App hat fünf Bereiche (Lernen, Sandbox, Level erstellen, Projekte, Einstellungen/Hilfe) und auf Telefonen Unteransichten (Welt, Tabelle, Graph, Debugger). Sie läuft als PWA ohne Server-Rewrites und in der Capacitor-WebView; Android benötigt die Zurück-Taste.

## Entscheidung
- Die Navigation ist ein typisierter Zustand im Store (diskriminierte Union je Bereich), synchronisiert mit `location.hash` (z. B. `#/learn/L01-vor-dem-felsen/table`). Pfadsegmente sind stabile englische Bezeichner; sichtbare Bezeichnungen kommen aus i18n.
- Browser-Zurück/Vor und Neuladen stellen die Ansicht wieder her; ungültige Hashes führen zur Startansicht mit Hinweis.
- Android-Zurück über `@capacitor/app` (`backButton`): offenen Dialog schließen → vorherige Ansicht → in der Startansicht Rückfrage vor dem Beenden. Ungespeicherte Änderungen gibt es dank Autosave nicht; laufende Simulationen werden pausiert.

## Alternativen
React Router o. ä.: zusätzliche Abhängigkeit für wenige Routen. History-API-Pfade: erfordern Server-Fallback, problematisch offline.

## Konsequenzen
Neue Abhängigkeit `@capacitor/app` (ADR-027). Deep Links auf Level funktionieren im Web.

## Test-/Compliance-Nachweis
E2E: Neuladen erhält Ansicht, Zurück-Navigation; Emulator: Zurück-Taste schließt Dialog, wechselt Ansicht und fragt vor dem Beenden.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
