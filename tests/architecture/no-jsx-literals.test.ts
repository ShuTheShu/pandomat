// ADR-023: no visible text literals in JSX; all user-facing text goes through i18n.
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { listSourceFiles } from '../support/source-files'

const TEXT_ATTRIBUTES = new Set(['aria-label', 'aria-description', 'title', 'alt', 'placeholder'])
const HAS_LETTER = /\p{L}/u

export function findJsxLiterals(source: string, fileName: string): string[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isJsxText(node) && HAS_LETTER.test(node.text)) found.push(node.text.trim())
    if (
      ts.isJsxAttribute(node) &&
      TEXT_ATTRIBUTES.has(node.name.getText(sf)) &&
      node.initializer !== undefined &&
      ts.isStringLiteral(node.initializer) &&
      HAS_LETTER.test(node.initializer.text)
    ) {
      found.push(node.initializer.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return found
}

describe('no JSX text literals (ADR-023)', () => {
  it('detects text children and text attributes', () => {
    expect(findJsxLiterals('const a = <p title="Hallo">Welt {x}</p>', 'a.tsx')).toEqual(['Hallo', 'Welt'])
    expect(findJsxLiterals('const a = <p className="card">{t(k)}</p>', 'a.tsx')).toEqual([])
  })

  it('src/**/*.tsx contains no visible literals', () => {
    const offenders = listSourceFiles('src')
      .filter((file) => file.endsWith('.tsx'))
      .flatMap((file) => findJsxLiterals(readFileSync(file, 'utf8'), file).map((text) => `${file}: ${text}`))
    expect(offenders).toEqual([])
  })
})
