// The download package (ADR-127): stageWebPackage copies the tested build unchanged and adds the
// starters, the read-me with the version and every license file the bundle needs.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { STARTERS, stageWebPackage } from '../../tools/package-web.mjs'

describe('stageWebPackage', () => {
  let work: string
  let dist: string
  let out: string

  beforeEach(() => {
    work = mkdtempSync(join(tmpdir(), 'pandomat-package-'))
    dist = join(work, 'dist')
    out = join(work, 'release', 'pandomat')
    mkdirSync(join(dist, 'assets'), { recursive: true })
    writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Pandomat</title>')
    writeFileSync(join(dist, 'assets', 'app-abc123.js'), 'console.log(1)')
  })

  afterEach(() => {
    rmSync(work, { recursive: true, force: true })
  })

  it('puts the unchanged build under app/ and everything else beside it', () => {
    const staged = stageWebPackage({ dist, out, version: '9.8.7' })
    for (const path of staged) expect(existsSync(join(out, path)), path).toBe(true)
    expect(readFileSync(join(out, 'app', 'assets', 'app-abc123.js'), 'utf8')).toBe('console.log(1)')
    // Nothing but the build is served: the server script and licenses live outside app/.
    expect(existsSync(join(out, 'app', 'server'))).toBe(false)
    expect(existsSync(join(out, 'app', 'LIESMICH.txt'))).toBe(false)
  })

  it('names the version in the read-me', () => {
    stageWebPackage({ dist, out, version: '9.8.7' })
    const readme = readFileSync(join(out, 'LIESMICH.txt'), 'utf8')
    expect(readme).toContain('Pandomat 9.8.7')
    expect(readme).not.toContain('{{VERSION}}')
  })

  it('ships the project license, the license texts and the third-party notices', () => {
    stageWebPackage({ dist, out, version: '1.0.0' })
    expect(readFileSync(join(out, 'lizenzen', 'LICENSE'), 'utf8')).toContain('MIT License')
    expect(existsSync(join(out, 'lizenzen', 'LICENSES', 'CC-BY-4.0.txt'))).toBe(true)
    expect(existsSync(join(out, 'lizenzen', 'LICENSES', 'LicenseRef-Brand.txt'))).toBe(true)
    expect(readFileSync(join(out, 'lizenzen', 'THIRD_PARTY_NOTICES.md'), 'utf8').length).toBeGreaterThan(1000)
  })

  it.skipIf(process.platform === 'win32')('makes the macOS starter executable', () => {
    stageWebPackage({ dist, out, version: '1.0.0' })
    expect(statSync(join(out, STARTERS[1])).mode & 0o111).not.toBe(0)
  })

  it('empties an earlier package first', () => {
    mkdirSync(out, { recursive: true })
    writeFileSync(join(out, 'stale.txt'), 'old')
    stageWebPackage({ dist, out, version: '1.0.0' })
    expect(existsSync(join(out, 'stale.txt'))).toBe(false)
  })

  it('refuses a missing build and a missing version', () => {
    expect(() => stageWebPackage({ dist: join(work, 'nope'), out, version: '1.0.0' })).toThrow(/pnpm build/)
    expect(() => stageWebPackage({ dist, out, version: '' })).toThrow(/version/)
  })
})

describe('starters', () => {
  const serve = readFileSync('tools/release/server/serve.ps1', 'utf8')
  const unix = readFileSync('tools/release/Pandomat starten (Mac, Linux).command', 'utf8')
  const windows = readFileSync('tools/release/Pandomat starten (Windows).cmd', 'utf8')

  it('serve on one fixed port, so the browser storage stays the same across updates', () => {
    expect(serve).toContain('param([int]$Port = 8317')
    expect(unix).toContain('PORT=8317')
  })

  it('listen on this computer only', () => {
    expect(serve).toContain('$url = "http://localhost:$Port/"')
    expect(unix).toContain('--bind 127.0.0.1')
  })

  it('never serve a file outside app/', () => {
    expect(serve).toContain("$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\\app'))")
    expect(serve).toMatch(/\$inside = \$file\.StartsWith\(\$root \+ /)
    expect(unix).toContain('cd "$(dirname "$0")/app"')
  })

  it('send the MIME types the hosting guide requires', () => {
    expect(serve).toContain("'.js'          = 'text/javascript; charset=utf-8'")
    expect(serve).toContain("'.webmanifest' = 'application/manifest+json; charset=utf-8'")
    expect(serve).toContain("'.svg'         = 'image/svg+xml'")
  })

  it('start the server script that the package contains', () => {
    expect(windows).toContain('-File "%~dp0server\\serve.ps1"')
  })
})
