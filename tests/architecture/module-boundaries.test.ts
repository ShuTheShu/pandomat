import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { listSourceFiles } from '../support/source-files'
import { MODULES, checkFiles, checkImport, collectImports } from './module-boundaries'

const f = (...parts: string[]) => join('src', ...parts)

describe('ADR-019 module boundaries', () => {
  it('the real source tree has no boundary violations', () => {
    expect(checkFiles(listSourceFiles('src'))).toEqual([])
  })

  it('src contains only directories listed in ADR-019', () => {
    const dirs = readdirSync('src').filter((name) => statSync(join('src', name)).isDirectory())
    expect(dirs.filter((d) => !(MODULES as readonly string[]).includes(d))).toEqual([])
  })

  it('rejects frameworks, DOM-near packages and Node built-ins in core', () => {
    const file = f('core', 'world.ts')
    expect(checkImport(file, { specifier: 'react', typeOnly: false })).toMatch(/must not import package/)
    expect(checkImport(file, { specifier: 'pixi.js', typeOnly: false })).toMatch(/must not import package/)
    expect(checkImport(file, { specifier: 'node:fs', typeOnly: false })).toMatch(/Node built-ins/)
    expect(checkImport(file, { specifier: '../ui/App', typeOnly: false })).toMatch(/core must not import ui/)
    expect(checkImport(file, { specifier: './sensors', typeOnly: false })).toBeUndefined()
    expect(checkImport(file, { specifier: '../../tests/x', typeOnly: false })).toMatch(
      /leaves the ADR-019 modules/,
    )
  })

  it('resolves directory imports to their module', () => {
    expect(checkImport(f('ui', 'App.tsx'), { specifier: '../i18n', typeOnly: false })).toBeUndefined()
    expect(checkImport(f('core', 'x.ts'), { specifier: '../i18n', typeOnly: false })).toMatch(
      /core must not import i18n/,
    )
  })

  it('enforces type-only access where ADR-019 requires it', () => {
    const file = f('render', 'world-renderer.ts')
    expect(checkImport(file, { specifier: '../core/world', typeOnly: false })).toMatch(/only types/)
    expect(checkImport(file, { specifier: '../core/world', typeOnly: true })).toBeUndefined()
    expect(checkImport(file, { specifier: 'pixi.js', typeOnly: false })).toBeUndefined()
  })

  it('ui reaches platform and storage only through state', () => {
    const file = f('ui', 'Editor.tsx')
    expect(checkImport(file, { specifier: '../platform/files', typeOnly: false })).toMatch(
      /ui must not import platform/,
    )
    expect(checkImport(file, { specifier: '@capacitor/share', typeOnly: false })).toMatch(
      /must not import package/,
    )
    expect(checkImport(file, { specifier: '../state/store', typeOnly: false })).toBeUndefined()
  })

  it('collects static, re-export, type-only and dynamic imports', () => {
    const refs = collectImports(
      [
        "import type { A } from './a'",
        "import { type B, type C } from './b'",
        "import { D, type E } from './d'",
        "export * from './f'",
        "export type { G } from './g'",
        "const h = import('./h')",
      ].join('\n'),
      'x.ts',
    )
    expect(refs).toEqual([
      { specifier: './a', typeOnly: true },
      { specifier: './b', typeOnly: true },
      { specifier: './d', typeOnly: false },
      { specifier: './f', typeOnly: false },
      { specifier: './g', typeOnly: true },
      { specifier: './h', typeOnly: false },
    ])
  })
})
