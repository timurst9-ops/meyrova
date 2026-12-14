import { describe, expect, it } from "vitest"
import { createDemoData } from "@/data/demo-data"
import { getMonthSummary, getPeriodAnalytics, sumTransactions } from "./finance"

const NOW = new Date("2026-12-15T10:00:00Z")

describe("finance calculations", () => {
  it("never counts transfers as income or expenses", () => {
    const data = createDemoData("ru", NOW)
    const transfers = data.transactions.filter((t) => t.type === "transfer")
    expect(transfers.length).toBeGreaterThan(0)
    expect(sumTransactions(transfers, data.accounts)).toEqual({ income: 0, expenses: 0 })

    const withoutTransfers = { ...data, transactions: data.transactions.filter((t) => t.type !== "transfer") }
    expect(getMonthSummary(data, NOW)).toEqual(getMonthSummary(withoutTransfers, NOW))
    expect(getPeriodAnalytics(data, "year", NOW).expenses).toBe(getPeriodAnalytics(withoutTransfers, "year", NOW).expenses)
  })
})
