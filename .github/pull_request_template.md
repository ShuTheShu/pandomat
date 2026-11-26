## What and why

<!-- Short description; name the affected PD/ADR/specification sections. -->

## Checks (actually run)

- [ ] `pnpm typecheck`
- [ ] `pnpm lint`
- [ ] `pnpm test` (coverage core/simulation ≥ 90 %, if affected)
- [ ] `pnpm build`
- [ ] `pnpm test:e2e`
- [ ] `python3 tools/validate_bundle.py`
- [ ] Android (`assembleDebug` / emulator), if affected – otherwise "not affected"

## Checklist

- [ ] No change to domain decisions without a new PD/ADR
- [ ] New diagnostic codes in the catalog and in `de.json`
- [ ] New dependencies with license in `docs/legal/third-party-licenses.md` (ADR-027)
- [ ] Visible texts only via i18n, accessibility considered (PD-010)
- [ ] `docs/development/progress.md` updated (for a milestone)

## Documentation ([guide](../docs/development/documentation.md))

- [ ] New decisions as one PD/ADR each; superseded records marked
- [ ] Specification updated where behavior changed
- [ ] `docs/architecture/` text and Mermaid diagrams updated where modules, stores or data flow changed
- [ ] User guide and "Unreleased" release notes updated for visible changes
- [ ] All documentation in English; German UI labels quoted and glossed
- [ ] `python tools/validate_bundle.py` green (ADR index, diagnostic catalog, links)
