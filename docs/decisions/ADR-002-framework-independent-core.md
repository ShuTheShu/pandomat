# ADR-002: Frameworkunabhängige Core Engine

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Render- und Editor-Frameworks wechseln schneller als formale Spielregeln. Referenztests brauchen eine identische Headless-Engine.

## Entscheidung
Core enthält nur TypeScript-Datentypen und pure Simulations-/Validierungsfunktionen; keine React-, PixiJS-, Flow- oder Capacitor-Imports. UI verbindet sich über typisierte Commands/Selectors.

## Alternativen
Spielregeln in React-Komponenten: schnelle Anfangsentwicklung, schwer testbar; Doppelimplementierung Runner/UI: Inkonsistenz.

## Konsequenzen
Klare Dependency-Richtung; Geschwindigkeits- und Animationsregler ändern nicht die Semantik.

## Test-/Compliance-Nachweis
Import-Verbot per Lint/Architekturtest und identische Golden-Ergebnisse im Headless- und UI-Lauf.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
