# ADR-111: The display font „Fredoka“ is bundled with the app (OFL-1.1)

**Status:** Accepted (2026-11-27; coding agent, on the project owner's request for the look of the name test page, PD-044)  
**Applies to:** Pandomat v1

## Context
PD-044 asks for the two-coloured name of the name test page (PD-043). That page drew the name and the slogan in the rounded font „Fredoka“, loaded from Google Fonts. The app cannot do that: the Content Security Policy allows only its own origin (ADR-033), the app works offline (ADR-026), and a font service would see every visit. The visual guidelines allow third-party fonts only with a documented license. The license of Fredoka, the SIL Open Font License 1.1, was not on the shipped allowlist of ADR-027.

## Decision
- The app bundles **Fredoka** as a variable font (weights 300–700) from the npm package `@fontsource-variable/fredoka` 5.3.0 (license `OFL-1.1`, copyright 2016 The Fredoka Project Authors). The font file is served from the app's own origin and precached by the service worker (`woff2` in the precache patterns), so it works offline. No font service is contacted.
- Only the **Latin subset** is declared (`src/ui/styles/fonts.css`, about 30 KB): it covers German letters, „“, … and –. Hebrew and Latin Extended are not shipped.
- The font is the token `--font-display`, used for the name, the slogan and the chapter titles of the path map. Body text, controls and editors keep the system font (`--font-body`); without the font file everything falls back to the system font.
- `OFL-1.1` joins the **shipped allowlist** of ADR-027, for fonts. The OFL allows bundling the font with software, also commercially. It forbids selling the font file on its own and reserves the font name for modified versions. We use the file unmodified, and its license text ships in `THIRD_PARTY_NOTICES.md`.

## Alternatives
- **Google Fonts:** blocked by the CSP, not offline, and it tells a third party about each visit.
- **System fonts only** (e.g. `ui-rounded`): there is a rounded system font on Apple devices only; elsewhere the name would look plain.
- **A license exception for the single package** (`license-exceptions.md`): it would have to be renewed with every version, although the license itself is unproblematic for fonts.
- **Drawing the name as an SVG:** the name could not be found or translated as text, and every new heading in the display font would need a new picture.

## Consequences
- New shipped dependency `@fontsource-variable/fredoka` (`third-party-licenses.md`, `npm-license-report.json`, `THIRD_PARTY_NOTICES.md`).
- About 30 KB more in the precache. `font-display: swap`: on the first visit the name may show briefly in the system font.
- Pixel baselines with the name or chapter titles change once.

## Evidence
- `pnpm licenses:check` (ADR-027) accepts the package. `tests/tools/license-policy.test.ts` checks that `OFL-1.1` is allowed for shipped packages.
- The offline E2E test (`e2e/pwa.spec.ts`) runs the app from the precache. The path-map pixel baseline shows the font.

## History
- 2026-11-27: written with PD-044.
