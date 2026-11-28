# `src/platform` – platform adapters

Web adapters behind small functions: downloads (`files.ts`), persistent storage and hide/close events (`storage.ts`), profiles in localStorage (`profiles.ts`), preferences (`preferences.ts`) and ids outside secure contexts (`ids.ts`). May import only types from `core/` and `@capacitor/*`. The Capacitor adapters (files, sharing, lifecycle, back button; ADR-024, ADR-025) follow with the Android build in M8, which the project owner postponed; nothing in `src` imports `@capacitor/*` yet.
