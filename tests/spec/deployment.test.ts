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

describe('closed test on Cloudflare Pages (ADR-110)', () => {
  const workflow = readFileSync('.github/workflows/web.yml', 'utf8')
  const setup = readFileSync('.github/workflows/cloudflare-pages-setup.yml', 'utf8')
  const gate =
    "if: github.event_name == 'push' && github.ref == 'refs/heads/main' && vars.DEPLOY_CLOUDFLARE == 'true'"

  /** The lines of one job, up to the next job (jobs are indented by two spaces). */
  function job(name: string): string {
    const header = `\n  ${name}:\n`
    const start = workflow.indexOf(header)
    if (start < 0) throw new Error(`job ${name} not found in web.yml`)
    const rest = workflow.slice(start + header.length)
    const end = rest.search(/\n {2}[a-z0-9-]+:\n/)
    return end < 0 ? rest : rest.slice(0, end)
  }

  it('deploys only from main, only when switched on, and only after every gate', () => {
    const deploy = job('deploy')
    expect(deploy).toContain('needs: [check, e2e, e2e-windows]')
    expect(deploy).toContain(`    ${gate}\n`)
  })

  it('uploads the dist/ that the check job built and tested', () => {
    const check = job('check')
    expect(check.indexOf('name: dist')).toBeGreaterThan(check.indexOf('run: pnpm build'))
    const deploy = job('deploy')
    expect(deploy).toMatch(/uses: actions\/download-artifact@v\d+\n\s+with:\n\s+name: dist\n\s+path: dist\n/)
    expect(deploy).toContain('command: pages deploy dist --project-name=pandomat --branch=main')
    expect(deploy).not.toContain('pnpm build')
    expect(deploy).not.toContain('actions/checkout')
  })

  it('takes the token from a secret and grants no write rights', () => {
    expect(workflow).toMatch(/^permissions:\n {2}contents: read\n/m)
    expect(workflow).not.toMatch(/: write/)
    expect(job('deploy')).toContain('apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}')
  })

  it('creates the project by hand and never uploads from the setup workflow', () => {
    expect(setup).toMatch(/^on:\n {2}workflow_dispatch:\n/m)
    expect(setup).toContain('command: pages project create pandomat --production-branch=main')
    expect(setup).not.toContain('pages deploy')
  })
})

describe('download package on GitHub releases (ADR-127)', () => {
  const release = readFileSync('.github/workflows/release.yml', 'utf8')
  const web = readFileSync('.github/workflows/web.yml', 'utf8')

  it('runs only for version tags, after every gate of web.yml', () => {
    expect(release).toMatch(/^on:\n {2}push:\n {4}tags: \['v\*'\]\n/m)
    expect(web).toMatch(/^ {2}workflow_call:\n/m)
    expect(release).toContain('uses: ./.github/workflows/web.yml')
    expect(release).toContain('needs: [gates]')
  })

  it('packs the dist/ that the gates built and tested, and checks the tag against the version', () => {
    expect(release).toMatch(/uses: actions\/download-artifact@v\d+\n\s+with:\n\s+name: dist\n\s+path: dist\n/)
    expect(release).not.toContain('pnpm build')
    expect(release).toContain('run: node tools/package-web.mjs')
    expect(release).toContain(`run: test "$TAG" = "v$(node -p "require('./package.json').version")"`)
  })

  it('keeps one stable asset name for the latest-download link', () => {
    expect(release).toContain('gh release create "$TAG" pandomat-web.zip')
    expect(release).toContain('--latest')
  })

  it('grants write rights to the release job only', () => {
    expect(release).toMatch(/^permissions:\n {2}contents: read\n/m)
    expect(release.match(/: write/g)).toHaveLength(1)
    const job = release.slice(release.indexOf('\n  release:\n'))
    expect(job).toContain('    permissions:\n      contents: write\n')
  })

  it('cannot deploy to the closed test, which needs a push to main', () => {
    expect(web).toContain("github.ref == 'refs/heads/main'")
  })
})
