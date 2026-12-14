import { format, isToday, isTomorrow, isYesterday } from "date-fns"
import { LOCALE_META } from "@/i18n"
import type { CurrencyCode, Locale } from "@/types"

const CURRENCY_SUFFIX: Record<Locale, string> = { ru: "сум", en: "UZS", uz: "so‘m" }

const numberFormatters = new Map<string, Intl.NumberFormat>()
function nf(locale: Locale, options: Intl.NumberFormatOptions = {}) {
  const key = `${locale}:${JSON.stringify(options)}`
  let formatter = numberFormatters.get(key)
  if (!formatter) {
    // uz-UZ grouping is not available everywhere; ru-RU gives the local "12 500 000" style.
    const intl = locale === "en" ? "en-US" : "ru-RU"
    formatter = new Intl.NumberFormat(intl, { maximumFractionDigits: 0, ...options })
    numberFormatters.set(key, formatter)
  }
  return formatter
}

export function formatNumber(value: number, locale: Locale): string {
  return nf(locale).format(value)
}

export function currencyLabel(currency: CurrencyCode, locale: Locale): string {
  return currency === "UZS" ? CURRENCY_SUFFIX[locale] : currency
}

/** 12 500 000 сум / 12,500,000 UZS / 12 500 000 so‘m / 1 250 USD */
export function formatMoney(
  amount: number,
  locale: Locale,
  opts: { signed?: boolean; currency?: CurrencyCode } = {},
): string {
  const sign = opts.signed ? (amount > 0 ? "+" : amount < 0 ? "−" : "") : amount < 0 ? "−" : ""
  return `${sign}${nf(locale).format(Math.abs(amount))} ${currencyLabel(opts.currency ?? "UZS", locale)}`
}

const COMPACT: Record<Locale, { m: string; k: string }> = {
  ru: { m: "млн", k: "тыс" },
  en: { m: "M", k: "K" },
  uz: { m: "mln", k: "ming" },
}

/** 12,5 млн — for chart axes and tight spaces. */
export function formatCompact(amount: number, locale: Locale): string {
  const abs = Math.abs(amount)
  const sep = locale === "en" ? "" : " "
  const f = nf(locale, { maximumFractionDigits: 1 })
  if (abs >= 1_000_000) return `${f.format(amount / 1_000_000)}${sep}${COMPACT[locale].m}`
  if (abs >= 1_000) return `${f.format(amount / 1_000)}${sep}${COMPACT[locale].k}`
  return f.format(amount)
}

export function formatDate(date: Date, pattern: string, locale: Locale): string {
  return format(date, pattern, { locale: LOCALE_META[locale].date })
}

/** "Today", "Tomorrow", or "Mon, 16 Dec" */
export function formatRelativeDay(
  date: Date,
  locale: Locale,
  labels: { today: string; tomorrow: string; yesterday?: string },
): string {
  if (isToday(date)) return labels.today
  if (isTomorrow(date)) return labels.tomorrow
  if (labels.yesterday && isYesterday(date)) return labels.yesterday
  return formatDate(date, "EEE, d MMM", locale)
}

export function formatTime(date: Date, locale: Locale): string {
  return formatDate(date, locale === "en" ? "h:mm a" : "HH:mm", locale)
}

export function capitalize(value: string): string {
  return value.charAt(0).toLocaleUpperCase() + value.slice(1)
}
