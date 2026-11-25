# Assets – Herkunft und Lizenzstatus

**Referenzgrafiken:** KI-generierte Bilder aus dieser Projektkonversation. Sie wurden für das visuelle Konzept erzeugt und sind in `assets-manifest.json` (Dateihash/Dateiname/Zweck/Quelle) und `docs/design/references/ASSET_PROVENANCE.md` verzeichnet. Nicht als einzelne Sprite-Bilddateien übernehmen: Proportionen, Labels und Funktionsdarstellungen können fehlerhaft sein.

**Freigabe des Projektinhabers (25.11.2026):** Der Projektinhaber hat die Referenzbilder in `docs/design/references` selbst generiert und ihre Verwendung freigegeben. Für den Panda (M6) wurde daraus nur die Formensprache übernommen (runder großer Kopf, kleiner Körper, schräge Augenflecken mit Glanzpunkt, Wangenröte); die Sprites sind neu gezeichnete Vektorformen ohne übernommene Bilddaten, weil die Referenzbilder Größen- und Richtungswidersprüche enthalten (siehe `ASSET_PROVENANCE.md`).

**Produktionsgrafiken:** Vom Coding-Agenten eigenständig zu erstellen und je Asset mit Quelle/Autor/Erstellungsdatum/Verwendungsrechten in einer aktualisierten Asset-Liste zu dokumentieren. Bei externen Icons/Fonts erst Lizenz des konkreten Pakets/Fonts prüfen; keine unlizenzierte Schriftdatei in das Projekt aufnehmen.

### Erfasste Produktionsgrafiken (Stand 25.11.2026, M3)

| Datei | Herkunft | Autor | Erstellt | Rechte |
|---|---|---|---|---|
| `src/assets/sprites/panda-<north|east|south>[-stepA|-stepB|-bend|-happy].svg` (15 Dateien, M6) | erzeugt mit `tools/generate-panda-sprites.mjs` aus gemeinsamen Vektorformen (ersetzt die drei M3-Pandas) | Coding-Agent (Claude) im Auftrag des Projekts | 25.11.2026 | eigenes Werk, Projektlizenz offen; Formensprache angelehnt an die Referenzbilder des Projektinhabers (siehe unten) |
| `src/assets/sprites/blossom.svg`, `rock.svg`, `bonsai.svg` | handgeschriebenes SVG in diesem Repository | Coding-Agent (Claude) im Auftrag des Projekts | 25.11.2026 | eigenes Werk, Projektlizenz offen |
| `public/icons/favicon.svg`, `icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png` (M6) | gerendert mit `tools/render-icons.mjs` aus `panda-south.svg` | Coding-Agent (Claude) im Auftrag des Projekts | 25.11.2026 | eigenes Werk, Projektlizenz offen |

Die Sprites sind nicht aus den Referenzbildern ausgeschnitten oder nachgezeichnet, sondern frei als Vektorformen nach dem Styleguide entworfen; sie enthalten keine fremden Bilddaten, Fonts oder externen Verweise. Hashes und Abmessungen stehen in `assets-manifest.json` (Rolle `production`), Pflege über `python tools/update_asset_manifest.py`. UI-Schrift: Systemschriften, keine eingebetteten Fonts.

**Projektlizenz:** für eigene Assets noch offen (`project-license.md`). Vor öffentlichen Releases Rechte/Asset-Provenienz und Darstellung der Marke „Panda Garden“ gesondert überprüfen.
