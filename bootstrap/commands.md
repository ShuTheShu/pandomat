# Installation and bootstrap notes for agents

**Do not treat this as a working app:** `package.template.json` deliberately contains the uninstallable placeholders `&lt;RESOLVE_COMPATIBLE_VERSION&gt;` and is only an installation plan. There are no app sources yet, no lockfile and no `android/` project.

## Controlled procedure

1. Check the Git status and preserve the existing M0 documentation.
2. Check the official compatibility tables of React, PixiJS, React Flow, Vite, Capacitor/Gradle/Android and Node.js.
3. Create the real `package.json` in the root from a current React/Vite/TypeScript scaffold; do **not** copy the template placeholders. If needed, generate templates in a temporary directory and integrate the sources into this existing repo.
4. Install the required packages from `bootstrap/dependencies.json` with pnpm; commit exact versions and the lockfile. Optional packages only when there is a justified need.
5. Implement `pnpm dev`, `pnpm build`, `pnpm test`, `pnpm test:e2e` as real scripts, not just empty entries.
6. Run `npx cap init` and `npx cap add android` according to the current official documentation; commit the Capacitor configuration and the `android/` project. Actually verify `assembleDebug` and an emulator run.
7. Choose a real license-check pipeline that generates npm and Gradle reports from the installed graph. Treat unknown licenses as blockers.

## Recommended order of the core packages (names, **no** version guarantee)

```text
Runtime:      react react-dom pixi.js @xyflow/react zustand @capacitor/core ajv idb
              @capacitor/app @capacitor/filesystem @capacitor/share
Build/Tests:  vite @vitejs/plugin-react typescript vitest @vitest/coverage-v8 @playwright/test
              vite-plugin-pwa jsdom @testing-library/react @testing-library/jest-dom
              @testing-library/user-event @axe-core/playwright
Android:      @capacitor/cli @capacitor/android
Quality:      eslint @eslint/js typescript-eslint eslint-plugin-react-hooks globals prettier
Do not use:   zod, i18n and router libraries (ADR-021, ADR-023, ADR-024)
```

Android: document the AVD/API, the exact Gradle/JDK/SDK combination and the test results. Before a public release, settle the root license, third-party notices, signing and store rules.
