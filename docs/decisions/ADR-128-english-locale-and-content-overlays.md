# ADR-128: English locale with a start-up locale loader and content overlays

**Status:** Accepted (2026-12-02; delegated to the coding agent by the project owner, PD-066)  
**Applies to:** Pandomat v1

## Context
PD-066 adds English to an app that had German only. ADR-023 built the i18n layer for one dictionary and named the way forward: "a later second language adds only one file and a locale selection". Two things were not covered: the shipped content (`src/content/*.json`: levels, lessons, glossary, learning path, retold tasks) holds German text next to data the engine reads, and many modules turn messages into values when they are first imported.

## Decision
- **Messages:** `src/i18n/locales/en.json` has exactly the keys and placeholders of `de.json`. `src/i18n` knows the locales `de` and `en` (`LOCALES`); `activateLocale(locale, messages)` switches the dictionary and the `Intl` rules (`de-DE`, `en-GB`). `resolveLocale(stored, browserLanguages)` implements PD-066: a stored choice, else the first browser language we have, else English.
- **The locale is fixed while the app runs.** `src/app/main.tsx` only resolves the locale (`src/state/language.ts`), loads it and then imports `src/app/start.tsx`, the former entry point. Every module that shows text or reads content is therefore evaluated after the locale is active. Switching the language stores it as a device preference (`pandomat:locale`) and reloads the page. If the English chunks cannot be loaded, the app starts in German instead of showing a blank page.
- **English is loaded on demand:** `en.json` and the content translations are dynamic imports, separate chunks that the service worker precaches like every other chunk. German stays in the main bundle, so the German app and all unit tests load nothing extra.
- **Content overlays:** the German JSON files stay the single source. A translation is an overlay `src/content/locales/<locale>/<file>.json` that maps the path of every display text to `{ text, source }`, where `source` is an FNV-1a hash of the German text it translates. `src/content/localize.ts` finds the display texts (keys such as `title`, `description`, `hints`, `paragraphs`, `name`, every value of `retell`, `from`/`to` of the renaming figure; array elements by their `id` or `levelId`, else by index) and `localizeContent` returns a translated copy. Ids, tags, sensor and action names, conditions and everything else the engine reads are never touched, so level ids, revisions and progress are the same in both languages.
- `src/content/overlays.ts` holds the overlays of the active locale; the content modules (`levels.ts`, `lessons.ts`, `glossary.ts`, `learn-path.ts`, `task-retell.ts`) apply them when they are first imported. Without overlays they return the German data unchanged.
- **Keeping translations current:** `pnpm i18n:content` (`tools/i18n-content.mjs`) reports missing, stale (the German changed since) and left-over entries; `template <dir>` writes the texts to translate, `apply <dir>` merges translations with the current hashes. `tests/i18n/english.test.ts` runs the same check in CI. A stale translation is still shown until it is updated, because it is closer than German.
- Quotation marks belong to the language: `ui.quoted` („{text}“ / “{text}”) replaces the German quotes that two places had in code.

## Alternatives
- **A full translated copy of each content file:** simple to load, but the level data (worlds, start programs) would exist twice and drift apart.
- **Translation keys inside the content files:** every level and lesson would need restructuring, and the German texts would move out of the files where content authors write them.
- **Switching the locale without a reload:** module-level texts, memoised content, the Pixi renderer and open editors would all need to react; a reload is reliable and the choice is rare.
- **An i18n library** (ADR-023's alternatives): still not needed for two languages without ICU features.
- **Reading the language in the content modules themselves:** content may import only types from `core` (ADR-019), so it cannot read preferences; the overlay registry keeps it pure.

## Consequences
- New user-visible text needs a German and an English message; the TypeScript type comes from `de.json`, and the test fails for a missing or extra English key or a changed placeholder.
- A change to a German content text makes its translation stale; `pnpm i18n:content` lists it, and `pnpm test` fails until it is translated (`template` → translate → `apply`).
- The PWA manifest and the page description in `index.html` stay German (one manifest per app); `<html lang>` is set at start-up.
- The E2E suite keeps running in German (`locale: 'de-DE'`); a separate E2E test runs the app in English.
- No new dependency.

## Evidence
- `src/content/localize.test.ts`: paths, duplicate paths, translated copy, missing/stale/extra report.
- `src/i18n/i18n.test.ts`: `resolveLocale`, switching messages, plurals, numbers and dates.
- `src/state/language.test.ts`, `src/ui/settings/LanguageSection.test.tsx`: the device preference and the settings section.
- `tests/i18n/english.test.ts`: `en.json` complete with the same placeholders, every content overlay complete and current, English texts free of German quotation marks, quoted labels consistent.
- `e2e/english.spec.ts`: the app in an English browser, and switching the language in the settings.

## History
- 2026-12-02: recorded together with PD-066.
- 2026-12-08: [ADR-144](ADR-144-chapter-recap.md) (PD-090): `example` is a text key directly under a chapter's `recap`.
