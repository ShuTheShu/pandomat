# Android-/Mobile-Plan

Die Web-App wird mit Capacitor in einer Android-WebView ausgeführt. Kein zweites UI-Projekt; keine Android-Store-Publikation in v1.

## Ergonomie

Smartphone: Tabelle bevorzugt, Welt/Automat/Debugger als eigene Tabs oder klar umschaltbare Ansichten. Tablet im Querformat bevorzugt Welt + Editor nebeneinander. Pinch/Pan mit bewusster Gestenführung. Layouts für Bildschirmtastatur, Safe Areas, Status-/Navigationsleiste, Hoch-/Querformat testen. 20×20-Raster muss per Zoom lesbar bleiben.

## Emulator-Abnahme

- App installieren und starten
- Welt bearbeiten, Mealy-Automat anlegen, ausführen und schrittweise debuggen
- Level erstellen ohne Login, zusätzliche Testwelt debuggen
- Projekt speichern, App stoppen und neu starten; Daten bleiben
- JSON-Import/Export testen (Storage Access Framework / Capacitor File API nach tatsächlicher Entscheidung)
- Offlinetest, Orientierung wechseln, Android Back und App-Hintergrund/Resume

SDK/JDK/Gradle/Capacitor-Mindestversionen zur Installationszeit überprüfen, nicht aus historischen Guides blind kopieren. Emulatorergebnisse mit AVD/Image-Version dokumentieren. Keystore niemals in Git committen.
