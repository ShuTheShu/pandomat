# ADR-014: Lizenz- und Asset-Governance

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Quellcode und Assets sollen eigenständig entstehen; viele Bibliotheken/Android-Tools bringen separate Lizenzpflichten.

## Entscheidung
Keine Root-LICENSE, bis Projektlizenz explizit gewählt. Jede installierte npm-/Android-Abhängigkeit mit Version, SPDX, Quelle, Notices und Runtime/Dev-Klassifikation dokumentieren; Asset-Provenienz pro Datei.

## Alternativen
Ungeprüfte Abhängigkeiten oder pauschal MIT für alles: rechts-/compliance-riskant.

## Konsequenzen
Lizenzaudit in CI, Transitive-Lizenzen und Android-Gradle-Abhängigkeiten nach Lockfile-Auswahl überprüfen, React Flow Pro vermeiden.

## Test-/Compliance-Nachweis
CI-Lizenzbericht und Notice-Abgleich, unknown/restricted dependency führt zu dokumentiertem Blocker.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
