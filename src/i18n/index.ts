// Lightweight typed i18n layer (ADR-023). German is the source language; English is loaded at
// start-up when the device chose it (ADR-128, PD-066). The locale never changes while the app runs:
// switching it reloads the page, so formatters, content and the renderer start fresh.
import type { Diagnostic } from '../core/diagnostics'
import de from './locales/de.json'

export type Messages = typeof de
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

export const LOCALES = ['de', 'en'] as const
export type Locale = (typeof LOCALES)[number]

const INTL_LOCALE: Readonly<Record<Locale, string>> = { de: 'de-DE', en: 'en-GB' }

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
}

/**
 * The language to start in (PD-066): a stored choice wins; otherwise the first browser language we
 * have, otherwise English, which more visitors read than German.
 */
export function resolveLocale(stored: string | undefined, browserLanguages: readonly string[]): Locale {
  if (isLocale(stored)) return stored
  for (const tag of browserLanguages) {
    const base = tag.toLowerCase().split('-')[0]
    if (isLocale(base)) return base
  }
  return 'en'
}

let locale: Locale = 'de'
let messages: Messages = de
let pluralRules = new Intl.PluralRules(INTL_LOCALE.de)
let numberFormat = new Intl.NumberFormat(INTL_LOCALE.de)
let dateTimeFormat = new Intl.DateTimeFormat(INTL_LOCALE.de, { dateStyle: 'medium', timeStyle: 'short' })
let timeFormat = new Intl.DateTimeFormat(INTL_LOCALE.de, { timeStyle: 'short' })
let dateFormat = new Intl.DateTimeFormat(INTL_LOCALE.de, { dateStyle: 'medium' })

/** Switches the messages; called once at start-up before any text is shown (ADR-128). */
export function activateLocale(next: Locale, nextMessages: Messages = de): void {
  locale = next
  messages = next === 'de' ? de : nextMessages
  const intl = INTL_LOCALE[next]
  pluralRules = new Intl.PluralRules(intl)
  numberFormat = new Intl.NumberFormat(intl)
  dateTimeFormat = new Intl.DateTimeFormat(intl, { dateStyle: 'medium', timeStyle: 'short' })
  timeFormat = new Intl.DateTimeFormat(intl, { timeStyle: 'short' })
  dateFormat = new Intl.DateTimeFormat(intl, { dateStyle: 'medium' })
}

export function currentLocale(): Locale {
  return locale
}

function lookup(path: string): string | undefined {
  let node: unknown = messages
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

/** Date and time in the active locale, e.g. „25.11.2026, 14:05“; empty for invalid input. */
export function formatDateTime(iso: string): string {
  const time = Date.parse(iso)
  return Number.isNaN(time) ? '' : dateTimeFormat.format(time)
}

/** Date in the active locale, e.g. „05.12.2026“; empty for invalid input. */
export function formatDate(iso: string): string {
  const time = Date.parse(iso)
  return Number.isNaN(time) ? '' : dateFormat.format(time)
}

/** Time of day, e.g. „14:05“; empty for invalid input. */
export function formatTime(iso: string): string {
  const time = Date.parse(iso)
  return Number.isNaN(time) ? '' : timeFormat.format(time)
}

/** Translate a plain message. Missing keys are programming errors and throw. */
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

/** All leaf keys of a dictionary, German by default (used by completeness tests). */
export function allMessageKeys(dictionary: unknown = de): string[] {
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
  walk(dictionary, '')
  return keys
}

export interface DiagnosticText {
  readonly title: string
  readonly detail: string
}

/**
 * Title and detail for a diagnostic (diagnostics-and-run-status.md). The key type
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
