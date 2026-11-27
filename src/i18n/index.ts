// Lightweight typed i18n layer (ADR-023). German is the only locale in v1.
import type { Diagnostic } from '../core/diagnostics'
import de from './locales/de.json'

type Messages = typeof de
type PluralSuffix = '_one' | '_other'

type LeafKeys<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` : LeafKeys<T[K], `${Prefix}${K}.`>
}[keyof T & string]

type AllKeys = LeafKeys<Messages>
type StripPlural<K extends string> = K extends `${infer Base}${PluralSuffix}` ? Base : never

/** Keys of plain messages. */
export type MessageKey = Exclude<AllKeys, `${string}${PluralSuffix}`>
/** Base keys of plural messages; the variant is chosen from `params.count`. */
export type PluralKey = StripPlural<AllKeys>

export type MessageParams = Readonly<Record<string, string | number>>

export const LOCALE = 'de-DE'

const pluralRules = new Intl.PluralRules(LOCALE)
const numberFormat = new Intl.NumberFormat(LOCALE)

function lookup(path: string): string | undefined {
  let node: unknown = de
  for (const segment of path.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined
    node = (node as Record<string, unknown>)[segment]
  }
  return typeof node === 'string' ? node : undefined
}

function interpolate(template: string, params: MessageParams): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    const value = params[name]
    if (value === undefined) return placeholder
    return typeof value === 'number' ? numberFormat.format(value) : value
  })
}

export function formatNumber(value: number): string {
  return numberFormat.format(value)
}

/** Translate a plain message. Missing keys are programming errors and throw. */
const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' })

/** Date and time for German readers, e.g. „25.11.2026, 14:05“; empty for invalid input. */
export function formatDateTime(iso: string): string {
  const time = Date.parse(iso)
  return Number.isNaN(time) ? '' : dateTimeFormat.format(time)
}

const timeFormat = new Intl.DateTimeFormat(LOCALE, { timeStyle: 'short' })

/** Time of day, e.g. „14:05“; empty for invalid input. */
export function formatTime(iso: string): string {
  const time = Date.parse(iso)
  return Number.isNaN(time) ? '' : timeFormat.format(time)
}

export function t(key: MessageKey, params: MessageParams = {}): string {
  const template = lookup(key)
  if (template === undefined) throw new Error(`Missing i18n key: ${key}`)
  return interpolate(template, params)
}

/** Translate a plural message, selecting `_one`/`_other` via Intl.PluralRules. */
export function tPlural(key: PluralKey, count: number, params: MessageParams = {}): string {
  const variant = pluralRules.select(count) === 'one' ? '_one' : '_other'
  const template = lookup(`${key}${variant}`) ?? lookup(`${key}_other`)
  if (template === undefined) throw new Error(`Missing i18n plural key: ${key}`)
  return interpolate(template, { ...params, count })
}

/** All leaf keys of the German dictionary (used by completeness tests). */
export function allMessageKeys(): string[] {
  const keys: string[] = []
  const walk = (node: unknown, prefix: string): void => {
    if (typeof node === 'string') {
      keys.push(prefix)
      return
    }
    if (typeof node === 'object' && node !== null) {
      for (const [k, v] of Object.entries(node)) walk(v, prefix ? `${prefix}.${k}` : k)
    }
  }
  walk(de, '')
  return keys
}

export interface DiagnosticText {
  readonly title: string
  readonly detail: string
}

/**
 * German title and detail for a diagnostic (diagnostics-and-run-status.md). The key type
 * `diagnostic.<code>.title` makes a missing text a type error for every DiagnosticCode.
 * `extra` lets the UI pass display values, e.g. a state name instead of its id.
 */
export function formatDiagnostic(diagnostic: Diagnostic, extra: MessageParams = {}): DiagnosticText {
  const params: Record<string, string | number> = {}
  for (const [name, value] of Object.entries(diagnostic.params)) {
    params[name] = typeof value === 'boolean' ? String(value) : value
  }
  // Runtime errors start with where they happened; callers that know the rule say more (PD-049).
  const at = typeof params.step === 'number' ? { at: t('runError.at', { step: params.step }) } : {}
  const merged = { ...params, ...at, ...extra }
  return {
    title: t(`diagnostic.${diagnostic.code}.title`, merged),
    detail: t(`diagnostic.${diagnostic.code}.detail`, merged),
  }
}
