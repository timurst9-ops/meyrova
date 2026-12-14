import { enUS, ru as ruLocale, uz as uzLocale, type Locale as DateLocale } from "date-fns/locale"
import type { Locale } from "@/types"
import { en } from "./dictionaries/en"
import { ru } from "./dictionaries/ru"
import { uz } from "./dictionaries/uz"
import type { Dictionary, TFunction, TranslationKey, TranslationParams } from "./types"

export type { Dictionary, TFunction, TranslationKey, TranslationParams }

export const LOCALES: Locale[] = ["ru", "en", "uz"]
export const DEFAULT_LOCALE: Locale = "ru"

export const LOCALE_META: Record<Locale, { label: string; short: string; intl: string; date: DateLocale }> = {
  ru: { label: "Русский", short: "RU", intl: "ru-RU", date: ruLocale },
  en: { label: "English", short: "EN", intl: "en-US", date: enUS },
  uz: { label: "O‘zbekcha", short: "UZ", intl: "uz-UZ", date: uzLocale },
}

const dictionaries: Record<Locale, Dictionary> = { ru, en, uz }

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as string[]).includes(value)
}

function lookup(dict: Dictionary, key: string): string | undefined {
  let node: unknown = dict
  for (const part of key.split(".")) {
    if (node && typeof node === "object" && part in node) {
      node = (node as Record<string, unknown>)[part]
    } else {
      return undefined
    }
  }
  return typeof node === "string" ? node : undefined
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}

export function createTranslator(locale: Locale): TFunction {
  const dict = dictionaries[locale]
  return (key, params) => interpolate(lookup(dict, key) ?? lookup(ru, key) ?? key, params)
}
