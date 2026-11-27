// License allowlists and evaluation per ADR-027 (pure functions, unit-tested in tests/tools).

export const SHIPPED_ALLOWED = new Set([
  'MIT',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  '0BSD',
  'Zlib',
  'CC0-1.0',
  // Fonts only (ADR-111): the display font may be bundled, its notice ships with the app.
  'OFL-1.1',
])

export const DEV_ALLOWED = new Set([
  ...SHIPPED_ALLOWED,
  'BlueOak-1.0.0',
  'CC-BY-4.0',
  'Python-2.0',
  'Unlicense',
  'MPL-2.0',
])

/** Evaluates simple SPDX expressions: OR needs one allowed operand, AND needs all. */
export function licenseAllowed(expression, allowed) {
  const expr = expression.replace(/[()]/g, ' ').trim()
  if (/\sOR\s/i.test(expr)) return expr.split(/\s+OR\s+/i).some((part) => licenseAllowed(part, allowed))
  if (/\sAND\s/i.test(expr)) return expr.split(/\s+AND\s+/i).every((part) => licenseAllowed(part, allowed))
  return allowed.has(expr)
}

/** Packages violating the policy; `scope` is 'shipped' or 'development', exceptions are `name@version` keys. */
export function findViolations(packages, exceptions = new Set()) {
  return packages.filter((p) => {
    const allowed = p.scope === 'shipped' ? SHIPPED_ALLOWED : DEV_ALLOWED
    return !licenseAllowed(p.license, allowed) && !exceptions.has(`${p.name}@${p.version}`)
  })
}

/** Parses `name@version` keys from the markdown table in docs/legal/license-exceptions.md. */
export function parseExceptions(markdown) {
  const rows = markdown.split('\n').filter((line) => line.startsWith('|'))
  return new Set(
    rows
      .slice(2)
      .map((row) => row.split('|').map((cell) => cell.trim().replace(/`/g, '')))
      .filter((cells) => cells[1] && cells[1] !== '–' && cells[1] !== '-')
      .map((cells) => `${cells[1]}@${cells[2]}`),
  )
}
