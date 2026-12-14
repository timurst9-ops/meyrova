import { createPersistentStore } from "@/lib/persistent-store"
import type { Locale } from "@/types"
import { DEFAULT_LOCALE, isLocale } from "./index"

export const localeStore = createPersistentStore<Locale>({
  key: "meyrova:locale",
  createInitial: () => {
    const browser = typeof navigator !== "undefined" ? navigator.language.slice(0, 2) : ""
    return isLocale(browser) ? browser : DEFAULT_LOCALE
  },
  parse: (raw) => (isLocale(raw) ? raw : null),
})
