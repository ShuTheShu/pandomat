# Assets – Herkunft und Lizenzstatus

**Referenzgrafiken:** KI-generierte Bilder aus dieser Projektkonversation. Sie wurden für das visuelle Konzept erzeugt und sind in `assets-manifest.json` (Dateihash/Dateiname/Zweck/Quelle) und `docs/design/references/ASSET_PROVENANCE.md` verzeichnet. Nicht als einzelne Sprite-Bilddateien übernehmen: Proportionen, Labels und Funktionsdarstellungen können fehlerhaft sein.

**Produktionsgrafiken:** Vom Coding-Agenten eigenständig zu erstellen und je Asset mit Quelle/Autor/Erstellungsdatum/Verwendungsrechten in einer aktualisierten Asset-Liste zu dokumentieren. Bei externen Icons/Fonts erst Lizenz des konkreten Pakets/Fonts prüfen; keine unlizenzierte Schriftdatei in das Projekt aufnehmen.

### Erfasste Produktionsgrafiken (Stand 25.11.2026, M3)

| Datei | Herkunft | Autor | Erstellt | Rechte |
|---|---|---|---|---|
| `src/assets/sprites/panda-north.svg`, `panda-east.svg`, `panda-south.svg` | handgeschriebenes SVG in diesem Repository | Coding-Agent (Claude) im Auftrag des Projekts | 25.11.2026 | eigenes Werk, Projektlizenz offen |
| `src/assets/sprites/blossom.svg`, `rock.svg`, `bonsai.svg` | handgeschriebenes SVG in diesem Repository | Coding-Agent (Claude) im Auftrag des Projekts | 25.11.2026 | eigenes Werk, Projektlizenz offen |

Die Sprites sind nicht aus den Referenzbildern ausgeschnitten oder nachgezeichnet, sondern frei als Vektorformen nach dem Styleguide entworfen; sie enthalten keine fremden Bilddaten, Fonts oder externen Verweise. Hashes und Abmessungen stehen in `assets-manifest.json` (Rolle `production`), Pflege über `python tools/update_asset_manifest.py`. UI-Schrift: Systemschriften, keine eingebetteten Fonts.

**Projektlizenz:** für eigene Assets noch offen (`project-license.md`). Vor öffentlichen Releases Rechte/Asset-Provenienz und Darstellung der Marke „Panda Garden“ gesondert überprüfen.
