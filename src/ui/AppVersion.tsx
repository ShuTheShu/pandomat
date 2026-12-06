import { formatDate, t } from '../i18n'
import { APP_COMMIT, APP_COMMIT_DATE, APP_VERSION } from './app-version'

export interface BuildInfo {
  readonly version: string
  readonly commit?: string | undefined
  readonly commitDate?: string | undefined
}

/**
 * „Version 1.0.0-rc.1 · Stand 05.12.2026 · 391db61“ (PD-074): with the commit a tester can tell
 * whether they see the newest state. Without Git information only the version.
 */
export function versionText(build: BuildInfo): string {
  const date = build.commitDate === undefined ? '' : formatDate(build.commitDate)
  if (build.commit === undefined || date === '') return t('settings.version', { version: build.version })
  return t('settings.versionBuild', { version: build.version, date, commit: build.commit })
}

export function AppVersion({ className }: { readonly className?: string }) {
  return (
    <p className={className}>
      {versionText({ version: APP_VERSION, commit: APP_COMMIT, commitDate: APP_COMMIT_DATE })}
    </p>
  )
}
