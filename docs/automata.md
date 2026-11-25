# Automatenmodell für Lernende und Entwickler

Ein **Mealy-Automat** wählt aus aktuellem Zustand und Sensorbelegung genau einen Übergang. Dieser Übergang enthält eine geordnete Folge von Aktionen und einen Folgezustand. Die Ausgabe liegt hier an der **Transition**, nicht am Zustand.

## Beispiel

Zustand `S0` aktiviert nur `onBlossom`:

| Bedingung | Aktionen | Folgezustand |
|---|---|---|
| `onBlossom=true` | `pickBlossom` | `S0` |
| `onBlossom=false` | `move` | `S0` |

Beide Regeln sind überschneidungsfrei, aber auf einer Torus-Welt ohne zusätzliche Stopp-Logik läuft dieses Beispiel möglicherweise unbegrenzt; deshalb muss die Aufgabe Endebedingungen/Schrittlimits enthalten. **Nicht** als vollständige Referenzlösung verwenden.

## Sensoren je Zustand

Der Lernende kann 0–5 der fünf Sensoren aktivieren. Bei `k` Sensoren gibt es `2^k` mögliche boolesche Belegungen (von 1 bis 32). `any` deckt mehrere Kombinationen ab, ohne deterministische Eindeutigkeit aufzugeben. Der Editor muss Überlappungen erkennen; eine unvollständige Übergangstabelle ist bearbeitbar, erzeugt beim tatsächlich nicht abgedeckten Zustand aber `NO_MATCHING_TRANSITION`.

## Stop und Status

`Stop` ist ein reservierter terminaler Zustand. Er beendet den Lauf normal. Der separate manuelle Stop zählt nicht als Levelerfolg; Fehler und Schrittlimit auch nicht. Alle Aktionen innerhalb einer Transition sind ein logischer Schritt.
