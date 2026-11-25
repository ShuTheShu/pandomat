# ADR-020: Kanonische Serialisierung und Inhalts-Hashes

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
`nonfunctional.md` verlangt bitweise gleichwertige Nachfolgezustände, `architecture.md` und das Levelmodell verlangen Inhalts-Hashes, um Testergebnisse an Level- und Automatenstand zu binden. Ein Verfahren war nicht festgelegt.

## Entscheidung
- `core` stellt `canonicalize(value): string` bereit: UTF-8-JSON ohne unnötige Leerzeichen, Objektschlüssel nach Unicode-Codepunkten sortiert, nur ganze Zahlen (alle v1-Formate sind ganzzahlig). Für diese Teilmenge entspricht das RFC 8785 (JCS).
- Mengen werden vor dem Serialisieren sortiert: `rocks`, `bonsais`, `blossoms` nach `(y, x)`; `states` und `transitions` nach `id`; `selectedSensors` in der kanonischen Reihenfolge `rockFront, rockLeft, rockRight, bonsaiFront, onBlossom`. Reihenfolgen mit Bedeutung bleiben erhalten: `actions`, `testCases`, `hints`, `decoration`.
- Hash = `sha256:` + Hex (Kleinbuchstaben) des SHA-256 über die kanonischen Bytes, berechnet in `persistence` über die Web Crypto API (`crypto.subtle`, verfügbar in Browser, Android-WebView und Node ≥ 20).
- `automatonHash` wird über die **semantische** Form berechnet: ohne Zustandsnamen und ohne Editor-Layout. Umbenennen oder Verschieben von Knoten macht Testergebnisse daher nicht ungültig. `levelHash` umfasst das gesamte Leveldokument.
- Determinismustests vergleichen kanonische Strings, nicht Objektidentität.

## Alternativen
Hash über rohe Dateien: abhängig von Formatierung und Reihenfolge. Eigene SHA-256-Implementierung im Core: unnötig, Web Crypto ist überall verfügbar.

## Konsequenzen
Exportierte Dateien werden kanonisch sortiert, aber lesbar eingerückt geschrieben (Einrückung beeinflusst den Hash nicht, da er über die kanonische Form läuft).

## Test-/Compliance-Nachweis
Property-Tests: Permutationen von Mengen ergeben denselben Hash; Umbenennen eines Zustands ändert `automatonHash` nicht, Ändern einer Bedingung schon; Roundtrip Export → Import ergibt identische kanonische Form.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
