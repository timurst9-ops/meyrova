import type { ru } from "./dictionaries/ru"

type DeepString<T> = { [K in keyof T]: T[K] extends string ? string : DeepString<T[K]> }

/** Shape every language must implement (derived from the Russian source). */
export type Dictionary = DeepString<typeof ru>

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>
}[keyof T & string]

/** Every translatable key, e.g. "tasks.category.work". */
export type TranslationKey = Leaves<Dictionary>

export type TranslationParams = Record<string, string | number>

export type TFunction = (key: TranslationKey, params?: TranslationParams) => string
