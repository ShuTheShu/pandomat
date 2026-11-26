// The hosting guide (docs/development/deployment.md, ADR-036) must name exactly the CSP of the build
// plus frame-ancestors, which only works as an HTTP header (ADR-033).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

function buildPolicy(): string {
  const config = readFileSync('vite.config.ts', 'utf8')
  const block = /CONTENT_SECURITY_POLICY = \[([\s\S]*?)\]\.join/.exec(config)?.[1]
  if (block === undefined) throw new Error('CONTENT_SECURITY_POLICY not found in vite.config.ts')
  return [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]).join('; ')
}

describe('hosting guide', () => {
  const guide = readFileSync('docs/development/deployment.md', 'utf8')

  it('names the build CSP plus frame-ancestors as HTTP header', () => {
    const header = `Content-Security-Policy: ${buildPolicy()}; frame-ancestors 'none'`
    expect(guide).toContain(header)
  })

  it('uses the same policy in the nginx example', () => {
    expect(guide).toContain(
      `add_header Content-Security-Policy "${buildPolicy()}; frame-ancestors 'none'" always;`,
    )
  })

  it('never allows unsafe-eval', () => {
    expect(buildPolicy()).not.toContain('unsafe-eval')
  })
})
