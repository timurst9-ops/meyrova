import type { Account, AppData, Locale } from "@/types"
import { DATA_VERSION } from "./demo-data"

/*
 * Pure, side-effect-free data migrations. They never touch storage; the
 * workspace store decides when to persist (with a backup first).
 */

function hasCoreShape(d: Partial<AppData>): boolean {
  return (
    Array.isArray(d.tasks) &&
    Array.isArray(d.transactions) &&
    Array.isArray(d.events) &&
    Array.isArray(d.notifications) &&
    Array.isArray(d.chat) &&
    !!d.profile &&
    typeof d.profile === "object"
  )
}

const MAIN_ACCOUNT_NAME: Record<Locale, string> = { ru: "Основная карта", en: "Main card", uz: "Asosiy karta" }
export const MIGRATED_ACCOUNT_ID = "acc_main"

/** v1 → v2: adds accounts and budgets; every transaction goes to one card. */
function v1ToV2(d: Partial<AppData>, locale: Locale, createdAt: string): AppData {
  const account: Account = {
    id: MIGRATED_ACCOUNT_ID,
    name: MAIN_ACCOUNT_NAME[locale],
    type: "card",
    currency: "UZS",
    openingBalance: 0,
    createdAt,
  }
  return {
    ...(d as AppData),
    version: 2,
    accounts: [account],
    budgets: [],
    transactions: (d.transactions ?? []).map((t) => ({ ...t, accountId: t.accountId ?? MIGRATED_ACCOUNT_ID })),
  }
}

/**
 * Validates data stored as `fromVersion` and upgrades it to DATA_VERSION.
 * Returns null for unknown versions or broken shapes (caller backs it up).
 */
export function migrateAppData(raw: unknown, fromVersion: number, locale: Locale, createdAt: string): AppData | null {
  if (!raw || typeof raw !== "object") return null
  const d = raw as Partial<AppData>
  if (!hasCoreShape(d)) return null
  let data: Partial<AppData> = d
  let version = fromVersion
  if (version === 1) {
    data = v1ToV2(data, locale, createdAt)
    version = 2
  }
  if (version !== DATA_VERSION) return null
  if (!Array.isArray(data.accounts) || !Array.isArray(data.budgets)) return null
  return { ...(data as AppData), version: DATA_VERSION }
}

/** Reads the pre-workspace document (`meyrova:data`, versions 1–2). */
export function importLegacyAppData(raw: unknown, locale: Locale, createdAt: string): { data: AppData; fromVersion: number } | null {
  if (!raw || typeof raw !== "object") return null
  const version = (raw as { version?: unknown }).version
  if (typeof version !== "number") return null
  const data = migrateAppData(raw, version, locale, createdAt)
  return data ? { data, fromVersion: version } : null
}
