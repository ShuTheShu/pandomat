// Version of the running app (package.json) and the commit it was built from, injected at build
// time by vite.config.ts (PD-074).
declare const __APP_VERSION__: string | undefined
declare const __APP_COMMIT__: string | undefined
declare const __APP_COMMIT_DATE__: string | undefined

const defined = (value: string | undefined): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined

export const APP_VERSION: string =
  defined(typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : undefined) ?? 'dev'

/** Short commit hash of the build, e.g. „391db61“; undefined without Git. */
export const APP_COMMIT: string | undefined = defined(
  typeof __APP_COMMIT__ === 'string' ? __APP_COMMIT__ : undefined,
)

/** Commit date of the build (ISO 8601); undefined without Git. */
export const APP_COMMIT_DATE: string | undefined = defined(
  typeof __APP_COMMIT_DATE__ === 'string' ? __APP_COMMIT_DATE__ : undefined,
)
