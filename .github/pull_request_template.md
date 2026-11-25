## Was und warum

<!-- Kurzbeschreibung; betroffene PD/ADR/Spezifikationsabschnitte nennen. -->

## Prüfungen (tatsächlich ausgeführt)

- [ ] `pnpm typecheck`
- [ ] `pnpm lint`
- [ ] `pnpm test` (Coverage core/simulation ≥ 90 %, falls betroffen)
- [ ] `pnpm build`
- [ ] `pnpm test:e2e`
- [ ] `python3 tools/validate_bundle.py`
- [ ] Android (`assembleDebug` / Emulator), falls betroffen – sonst „nicht betroffen“

## Checkliste

- [ ] Keine Änderung fachlicher Entscheidungen ohne neue PD/ADR
- [ ] Neue Diagnosecodes im Katalog und in `de.json`
- [ ] Neue Abhängigkeiten mit Lizenz in `docs/legal/third-party-licenses.md` (ADR-027)
- [ ] Sichtbare Texte nur über i18n, Barrierefreiheit beachtet (PD-010)
- [ ] `docs/development/progress.md` aktualisiert (bei Meilenstein)
