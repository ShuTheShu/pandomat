// Module boundary rules from ADR-019, evaluated with the TypeScript compiler API.
import { readFileSync } from 'node:fs'
import { dirname, join, normalize, relative, sep } from 'node:path'
import ts from 'typescript'

export const MODULES = [
  'core',
  'simulation',
  'persistence',
  'platform',
  'i18n',
  'state',
  'render',
  'ui',
  'assets',
  'content',
  'app',
] as const
export type ModuleName = (typeof MODULES)[number]

type Access = 'full' | 'type'

interface ModuleRule {
  readonly modules: Readonly<Partial<Record<ModuleName, Access>>>
  /** Allowed bare package specifiers; a trailing `/*` allows subpaths. */
  readonly packages: readonly string[]
}

const ALL_MODULES = Object.fromEntries(MODULES.map((m) => [m, 'full'])) as Record<ModuleName, Access>

export const RULES: Readonly<Record<ModuleName, ModuleRule>> = {
  core: { modules: { core: 'full' }, packages: [] },
  simulation: { modules: { core: 'full', simulation: 'full' }, packages: [] },
  persistence: {
    modules: { core: 'full', simulation: 'type', persistence: 'full' },
    packages: ['ajv', 'ajv/*', 'idb'],
  },
  platform: { modules: { core: 'type', platform: 'full' }, packages: ['@capacitor/*'] },
  i18n: { modules: { core: 'type', i18n: 'full' }, packages: [] },
  state: {
    modules: {
      core: 'full',
      simulation: 'full',
      persistence: 'full',
      platform: 'full',
      i18n: 'full',
      content: 'full',
      state: 'full',
    },
    packages: ['zustand', 'zustand/*'],
  },
  render: { modules: { core: 'type', assets: 'full', render: 'full' }, packages: ['pixi.js', 'pixi.js/*'] },
  ui: {
    modules: { core: 'full', state: 'full', render: 'full', i18n: 'full', ui: 'full' },
    packages: ['react', 'react/*', 'react-dom', 'react-dom/*', '@xyflow/react', '@xyflow/react/*'],
  },
  assets: { modules: { assets: 'full' }, packages: [] },
  content: { modules: { core: 'type', content: 'full' }, packages: [] },
  // virtual:pwa-register is provided by vite-plugin-pwa at build time (service worker, ADR-026/032).
  app: {
    modules: ALL_MODULES,
    packages: ['react', 'react/*', 'react-dom', 'react-dom/*', 'virtual:pwa-register'],
  },
}

export interface ImportRef {
  readonly specifier: string
  readonly typeOnly: boolean
}

export interface Violation {
  readonly file: string
  readonly specifier: string
  readonly reason: string
}

/** Module of a source file (`src/<module>/...`) or, with `allowModuleRoot`, of an import target such as `src/i18n`. */
export function moduleOf(path: string, srcRoot = 'src', allowModuleRoot = false): ModuleName | undefined {
  const rel = relative(srcRoot, path).split(sep)
  if (rel[0] === '..') return undefined
  const name = rel.length > 1 || allowModuleRoot ? rel[0] : undefined
  return MODULES.find((m) => m === name)
}

export function collectImports(source: string, fileName: string): ImportRef[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
  const refs: ImportRef[] = []
  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const clause = stmt.importClause
      const allSpecifiersTypeOnly =
        clause?.namedBindings !== undefined &&
        ts.isNamedImports(clause.namedBindings) &&
        clause.name === undefined &&
        clause.namedBindings.elements.length > 0 &&
        clause.namedBindings.elements.every((e) => e.isTypeOnly)
      const clauseTypeOnly = clause?.phaseModifier === ts.SyntaxKind.TypeKeyword
      refs.push({ specifier: stmt.moduleSpecifier.text, typeOnly: clauseTypeOnly || allSpecifiersTypeOnly })
    } else if (
      ts.isExportDeclaration(stmt) &&
      stmt.moduleSpecifier &&
      ts.isStringLiteral(stmt.moduleSpecifier)
    ) {
      refs.push({ specifier: stmt.moduleSpecifier.text, typeOnly: stmt.isTypeOnly })
    }
  }
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] !== undefined &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      refs.push({ specifier: node.arguments[0].text, typeOnly: false })
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return refs
}

function packageAllowed(specifier: string, allowed: readonly string[]): boolean {
  return allowed.some((p) => (p.endsWith('/*') ? specifier.startsWith(p.slice(0, -1)) : specifier === p))
}

export function checkImport(file: string, ref: ImportRef, srcRoot = 'src'): string | undefined {
  const from = moduleOf(file, srcRoot)
  if (from === undefined) return 'file is not inside a module listed in ADR-019'
  const rule = RULES[from]
  if (ref.specifier.startsWith('.')) {
    const target = normalize(join(dirname(file), ref.specifier))
    const to = moduleOf(target, srcRoot, true)
    if (to === undefined) return `relative import leaves the ADR-019 modules (${target})`
    const access = rule.modules[to]
    if (access === undefined) return `${from} must not import ${to}`
    if (access === 'type' && !ref.typeOnly) return `${from} may import only types from ${to}`
    return undefined
  }
  if (ref.specifier.startsWith('node:')) return 'Node built-ins are not allowed in src'
  if (!packageAllowed(ref.specifier, rule.packages)) return `${from} must not import package ${ref.specifier}`
  return undefined
}

export function checkFiles(files: readonly string[], srcRoot = 'src'): Violation[] {
  return files.flatMap((file) => {
    const refs = collectImports(readFileSync(file, 'utf8'), file)
    return refs.flatMap((ref) => {
      const reason = checkImport(file, ref, srcRoot)
      return reason === undefined ? [] : [{ file, specifier: ref.specifier, reason }]
    })
  })
}
