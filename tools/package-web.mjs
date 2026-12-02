// Stages the downloadable web package (ADR-127) from a finished build:
//
//   pnpm build && pnpm package:web            ->  release/pandomat/
//
//   release/pandomat/
//     app/                                     the unchanged dist/ (upload this to a web server)
//     server/serve.ps1                         local web server for Windows
//     Pandomat starten (Windows).cmd           double-click starter for Windows
//     Pandomat starten (Mac, Linux).command    double-click starter for macOS, `sh` on Linux
//     LIESMICH.txt                             German and English read-me with the version
//     lizenzen/                                LICENSE, LICENSES/, THIRD_PARTY_NOTICES.md
//
// CI zips the folder as pandomat-web.zip and attaches it to the GitHub release
// (.github/workflows/release.yml). The script only copies files; it never builds.
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const STARTERS = ['Pandomat starten (Windows).cmd', 'Pandomat starten (Mac, Linux).command']

/**
 * Copies `dist` and the release files into `out` (emptied first) and returns the staged paths,
 * relative to `out`. `root` is the repository root that holds `tools/release/` and the licenses.
 */
export function stageWebPackage({ root = '.', dist = 'dist', out = 'release/pandomat', version }) {
  if (!existsSync(join(dist, 'index.html')))
    throw new Error(`${dist}/index.html is missing: run pnpm build first`)
  if (typeof version !== 'string' || version === '') throw new Error('version is missing')
  const source = join(root, 'tools', 'release')

  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  cpSync(dist, join(out, 'app'), { recursive: true })
  cpSync(join(source, 'server'), join(out, 'server'), { recursive: true })
  for (const starter of STARTERS) cpSync(join(source, starter), join(out, starter))
  // The read-me names the version so a teacher can tell two downloads apart.
  const readme = readFileSync(join(source, 'LIESMICH.txt'), 'utf8').replaceAll('{{VERSION}}', version)
  writeFileSync(join(out, 'LIESMICH.txt'), readme)

  const licenses = join(out, 'lizenzen')
  mkdirSync(licenses)
  cpSync(join(root, 'LICENSE'), join(licenses, 'LICENSE'))
  cpSync(join(root, 'LICENSES'), join(licenses, 'LICENSES'), { recursive: true })
  cpSync(join(root, 'THIRD_PARTY_NOTICES.md'), join(licenses, 'THIRD_PARTY_NOTICES.md'))

  // Double-click on macOS needs the execute bit; zip keeps it (no effect on Windows).
  chmodSync(join(out, STARTERS[1]), 0o755)
  return [
    'app/index.html',
    'server/serve.ps1',
    ...STARTERS,
    'LIESMICH.txt',
    'lizenzen/LICENSE',
    'lizenzen/THIRD_PARTY_NOTICES.md',
  ]
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
  stageWebPackage({ version })
  console.log(`Staged Pandomat ${version} in release/pandomat/`)
}
