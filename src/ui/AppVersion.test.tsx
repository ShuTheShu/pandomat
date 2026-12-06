import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { APP_COMMIT, APP_VERSION } from './app-version'
import { AppVersion, versionText } from './AppVersion'

describe('version with the commit of the build (PD-074)', () => {
  it('names version, commit date and short hash', () => {
    expect(
      versionText({ version: '1.0.0-rc.1', commit: '391db61', commitDate: '2026-12-05T18:44:12+01:00' }),
    ).toBe('Version 1.0.0-rc.1 · Stand 05.12.2026 · 391db61')
  })

  it('names only the version without Git information', () => {
    expect(versionText({ version: '1.0.0' })).toBe('Version 1.0.0')
    expect(versionText({ version: '1.0.0', commit: 'abc1234' })).toBe('Version 1.0.0')
    expect(versionText({ version: '1.0.0', commit: 'abc1234', commitDate: 'kaputt' })).toBe('Version 1.0.0')
  })

  it('shows the build this app was made from', () => {
    render(<AppVersion className="app-version" />)
    const line = screen.getByText((text) => text.startsWith(`Version ${APP_VERSION}`))
    expect(line).toHaveClass('app-version')
    if (APP_COMMIT !== undefined) expect(line).toHaveTextContent(APP_COMMIT)
  })
})
