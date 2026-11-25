# ADR-001: Gemeinsame Web-/Android-Codebasis

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Panda Garden muss Desktopbrowser, PWA und Android-Handys/Tablets aus einer fachlich identischen Anwendung bedienen.

## Entscheidung
React/TypeScript/Vite als gemeinsame UI/Engine, Capacitor als Android-Hülle. Keine separate native Kotlin- oder Flutter-Neuimplementierung.

## Alternativen
Separates Android-Frontend: doppelte Wartung. Unity/Godot: überdimensioniert für die kombinierte Lern- und Automatenoberfläche.

## Konsequenzen
Einheitliche Logik und Datenformate; Android-WebView-Limits, Dateiaustausch und Touch-Bedienung gesondert behandeln.

## Test-/Compliance-Nachweis
CI-Web-Build, Android assembleDebug, Emulator-Smoke mit Speichern und Debugger.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
