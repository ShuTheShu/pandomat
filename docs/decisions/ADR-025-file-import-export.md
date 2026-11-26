# ADR-025: File import and export on web and Android

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
`.pgworld.json`, `.pglevel.json`, `.pgproject.json`, `.pgpack.json` and `.pgbackup.json` should be importable and exportable on all platforms; `mobile.md` left the Android implementation open.

## Decision
- **Import** everywhere via `<input type="file" accept=".json,application/json">`; in the Capacitor WebView this opens the system file picker. Then the size check before `JSON.parse` (PD-007), schema, migration, semantics, conflict dialog.
- **Export on the web:** `Blob` + download link with the file name `<slug>.<type>.json` (slug: ASCII, lowercase, `-`).
- **Export on Android:** `@capacitor/filesystem` writes to `Directory.Cache`, `@capacitor/share` opens the share sheet (save to Files, Drive, email). No storage permissions.
- Opening files from other apps (intent filter) is not part of v1.

## Alternatives
- Storage Access Framework directly via an own plugin: more native code.
- Web Share API in the browser: inconsistent support.

## Consequences
`@capacitor/filesystem` and `@capacitor/share` change from "optional" to required dependencies (ADR-027). The platform adapter encapsulates both paths behind an interface in `platform/`.

## Evidence
E2E roundtrip in the browser; emulator test of export via the share sheet and import via the file picker.

## History
- Translated to English on 2026-11-26.
