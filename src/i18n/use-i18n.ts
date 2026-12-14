"use client"

import { useEffect, useMemo, useSyncExternalStore } from "react"
import type { Locale } from "@/types"
import { DEFAULT_LOCALE, LOCALE_META, createTranslator } from "./index"
import { localeStore } from "./locale-store"

/** Active locale, translator and locale-aware metadata. */
export function useI18n() {
  const stored = useSyncExternalStore(
    localeStore.subscribe,
    localeStore.getSnapshot,
    localeStore.getServerSnapshot,
  )
  const locale: Locale = stored ?? DEFAULT_LOCALE
  const t = useMemo(() => createTranslator(locale), [locale])

  return {
    locale,
    t,
    meta: LOCALE_META[locale],
    setLocale: (next: Locale) => localeStore.replace(next),
  }
}

/** Keeps <html lang> in sync with the selected language. */
export function useHtmlLang() {
  const { locale } = useI18n()
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
}
