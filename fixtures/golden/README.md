# Engine Golden Cases

`engine-cases.json` enthält **31** normativ aus `game-semantics.md` abgeleitete Beispiele. `operation.type=actions` enthält eine **atomare Aktionsfolge**; bei Fehler ist der erwartete Endweltzustand die unveränderte Ausgangswelt. `operation.type=readSensors` enthält erwartete Bool-Werte. Der zukünftige TypeScript-Testadapter muss diese Cases ausführen und strikt vergleichen. Der Paketvalidator prüft nur Struktur und Plausibilität, **nicht** die noch nicht vorhandene App-Engine.
