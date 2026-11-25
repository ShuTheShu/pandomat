// Runs the Python specification preflight with whichever Python 3 launcher exists (python3, python, py -3).
import { spawnSync } from 'node:child_process'

const candidates = [
  ['python3', []],
  ['python', []],
  ['py', ['-3']],
]

for (const [command, prefix] of candidates) {
  const probe = spawnSync(command, [...prefix, '--version'], { encoding: 'utf8' })
  const version = `${probe.stdout ?? ''}${probe.stderr ?? ''}`
  if (probe.status !== 0 || !/Python 3\./.test(version)) continue
  const run = spawnSync(command, [...prefix, 'tools/validate_bundle.py'], { stdio: 'inherit' })
  process.exit(run.status ?? 1)
}

console.error('spec-check: no Python 3 interpreter found (tried python3, python, py -3).')
process.exit(1)
