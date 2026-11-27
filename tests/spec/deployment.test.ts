// The hosting guide (docs/development/deployment.md, ADR-078, PD-040) must recommend exactly the CSP
// of the build as HTTP header, without frame-ancestors: other pages may embed the app (PD-040).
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

  it('names the build CSP as HTTP header', () => {
    expect(guide).toContain(`Content-Security-Policy: ${buildPolicy()}\n`)
  })

  it('uses the same policy in the nginx example', () => {
    expect(guide).toContain(`add_header Content-Security-Policy "${buildPolicy()}" always;`)
  })

  it('does not forbid embedding', () => {
    expect(guide).not.toMatch(/frame-ancestors\s+'none'/)
    expect(buildPolicy()).not.toContain('frame-ancestors')
  })

  it('never allows unsafe-eval', () => {
    expect(buildPolicy()).not.toContain('unsafe-eval')
  })
})
