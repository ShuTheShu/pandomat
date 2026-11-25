# ADR-008: PixiJS für die Weltansicht

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Kleine zweidimensionale Rasterwelten sollen sanfte Animationen und eine eigene hochwertige Illustration haben.

## Entscheidung
PixiJS als reinen Renderer für Welt, Objekte und Animationszustand einsetzen. Engine/Editor-Semantik bleiben unabhängig.

## Alternativen
SVG-only: für Prototyp möglich, für aufwendigere Sprite-Welt weniger attraktiv; Phaser: unnötige weitere Game-Engine-Logik.

## Konsequenzen
WebGL-/Fallback-Verhalten auf mobilen WebViews testen; Produktions-Assets als eigene Dateien; 20×20 Zoom/Pan.

## Test-/Compliance-Nachweis
Visuelle Regression in 4 Richtungen/20×20, Android-Emulator-Rendering, gleicher Core ohne PixiJS.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
