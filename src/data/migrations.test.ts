import { describe, expect, it } from "vitest"
import { DATA_VERSION, createDemoData } from "./demo-data"
import { MIGRATED_ACCOUNT_ID, importLegacyAppData, migrateAppData } from "./migrations"

const NOW = new Date("2026-12-15T10:00:00Z")

/** A Phase 1 document: no accounts/budgets, no accountId on transactions. */
function phase1Doc() {
  const v2 = createDemoData("ru", NOW)
  return {
    version: 1,
    profile: { ...v2.profile, name: "Тимур" },
    tasks: v2.tasks,
    transactions: v2.transactions
      .filter((t) => t.type !== "transfer")
      .map((t) => {
        const legacy: Partial<typeof t> = { ...t }
        delete legacy.accountId
        delete legacy.toAccountId
        return legacy
      }),
    events: v2.events,
    notifications: v2.notifications,
    chat: [{ id: "m1", role: "user", text: "hi", createdAt: NOW.toISOString() }],
    focus: v2.focus,
  }
}

describe("migrateAppData", () => {
  it("upgrades v1 to v2 and keeps the user's data", () => {
    const v1 = phase1Doc()
    const v2 = migrateAppData(v1, 1, "en", NOW.toISOString())!
    expect(v2.version).toBe(DATA_VERSION)
    expect(v2.profile.name).toBe("Тимур")
    expect(v2.tasks).toEqual(v1.tasks)
    expect(v2.chat).toEqual(v1.chat)
    expect(v2.transactions).toHaveLength(v1.transactions.length)
    expect(v2.transactions.every((t) => t.accountId === MIGRATED_ACCOUNT_ID)).toBe(true)
    expect(v2.accounts).toEqual([expect.objectContaining({ id: MIGRATED_ACCOUNT_ID, name: "Main card", currency: "UZS" })])
    expect(v2.budgets).toEqual([])
  })

  it("is idempotent for current data", () => {
    const data = createDemoData("ru", NOW)
    expect(migrateAppData(data, DATA_VERSION, "ru", NOW.toISOString())).toEqual(data)
  })

  it("rejects unknown versions and broken shapes", () => {
    expect(migrateAppData(createDemoData("ru", NOW), 3, "ru", "")).toBeNull()
    expect(migrateAppData({ version: 2, tasks: [] }, 2, "ru", "")).toBeNull()
    expect(migrateAppData(null, 1, "ru", "")).toBeNull()
  })
})

describe("importLegacyAppData", () => {
  it("reads both legacy versions", () => {
    expect(importLegacyAppData(phase1Doc(), "ru", "")?.fromVersion).toBe(1)
    expect(importLegacyAppData(createDemoData("ru", NOW), "ru", "")?.fromVersion).toBe(2)
  })

  it("returns null for data without a version", () => {
    expect(importLegacyAppData({ tasks: [] }, "ru", "")).toBeNull()
  })
})

describe("demo data", () => {
  it("contains only fictional people and institutions", () => {
    const data = createDemoData("en", NOW)
    expect(data.profile.name).toBe("Amir")
    expect(data.profile.email).toBe("demo@meyrova.app")
    for (const a of data.accounts) if (a.institution) expect(a.institution).toMatch(/Demo/)
  })
})
