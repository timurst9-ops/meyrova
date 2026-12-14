import { describe, expect, it } from "vitest"
import { createDemoData } from "@/data/demo-data"
import type { AppData, Transaction } from "@/types"
import {
  DEMO_RATES_TO_UZS,
  accountBalances,
  budgetLevel,
  budgetLevelChanges,
  getAccountSummaries,
  getBudgetStatuses,
  getMonthSummary,
  getPeriodAnalytics,
  openingBalanceFor,
  sumTransactions,
  toUZS,
  validateTransfer,
} from "./finance"

const NOW = new Date("2026-12-15T10:00:00Z")

function data(): AppData {
  return createDemoData("ru", NOW)
}

describe("finance calculations", () => {
  it("never counts transfers as income or expenses", () => {
    const d = data()
    const transfers = d.transactions.filter((t) => t.type === "transfer")
    expect(transfers.length).toBeGreaterThan(0)
    expect(sumTransactions(transfers, d.accounts)).toEqual({ income: 0, expenses: 0 })

    const withoutTransfers = { ...d, transactions: d.transactions.filter((t) => t.type !== "transfer") }
    expect(getMonthSummary(d, NOW)).toEqual(getMonthSummary(withoutTransfers, NOW))
    expect(getPeriodAnalytics(d, "year", NOW).expenses).toBe(getPeriodAnalytics(withoutTransfers, "year", NOW).expenses)
  })

  it("a transfer moves money between balances and keeps the total", () => {
    const d = data()
    const [from, to] = d.accounts.filter((a) => a.currency === "UZS")
    const before = accountBalances(d.accounts, d.transactions)
    const tx: Transaction = { id: "t1", title: "t", amount: 100_000, type: "transfer", category: "transfer", date: NOW.toISOString(), accountId: from.id, toAccountId: to.id }
    const after = accountBalances(d.accounts, [...d.transactions, tx])
    expect(after.get(from.id)).toBe(before.get(from.id)! - 100_000)
    expect(after.get(to.id)).toBe(before.get(to.id)! + 100_000)
    expect(getAccountSummaries({ ...d, transactions: [...d.transactions, tx] }).totalUZS).toBe(getAccountSummaries(d).totalUZS)
  })

  it("editing a balance adjusts the opening balance and keeps the history", () => {
    const d = data()
    const account = d.accounts[0]
    const opening = openingBalanceFor(account.id, 5_000_000, d.transactions)
    const edited = d.accounts.map((a) => (a.id === account.id ? { ...a, openingBalance: opening } : a))
    expect(accountBalances(edited, d.transactions).get(account.id)).toBe(5_000_000)
  })

  it("converts with the fixed demo rates", () => {
    expect(toUZS(1_000, "USD")).toBe(1_000 * DEMO_RATES_TO_UZS.USD)
    expect(toUZS(500, "EUR")).toBe(500 * DEMO_RATES_TO_UZS.EUR)
    expect(toUZS(42, "UZS")).toBe(42)
  })
})

describe("transfer validation", () => {
  const d = data()
  const uzs = d.accounts.filter((a) => a.currency === "UZS")
  const balances = accountBalances(d.accounts, d.transactions)

  it("refuses the same account, other currencies and missing funds", () => {
    const [a, b] = uzs
    expect(validateTransfer(d, { fromAccountId: a.id, toAccountId: a.id, amount: 1 })).toBe("sameAccount")
    expect(validateTransfer(d, { fromAccountId: a.id, toAccountId: b.id, amount: balances.get(a.id)! + 1 })).toBe("insufficientFunds")
    expect(validateTransfer(d, { fromAccountId: a.id, toAccountId: b.id, amount: 0 })).toBe("amountRequired")
    expect(validateTransfer(d, { fromAccountId: a.id, toAccountId: b.id, amount: 1 })).toBeNull()

    const usd = { id: "usd", name: "USD", type: "card" as const, currency: "USD" as const, openingBalance: 100, createdAt: NOW.toISOString() }
    expect(validateTransfer({ ...d, accounts: [...d.accounts, usd] }, { fromAccountId: a.id, toAccountId: "usd", amount: 1 })).toBe("currencyMismatch")
  })
})

describe("budgets", () => {
  it("switches level at 80% and 100%", () => {
    expect([79, 80, 99, 100, 150].map(budgetLevel)).toEqual(["ok", "warning", "warning", "exceeded", "exceeded"])
  })

  it("reports each threshold once, when it is crossed", () => {
    const d = { ...data(), budgets: [{ category: "education" as const, limit: 1_000_000 }] }
    const account = d.accounts.find((a) => a.currency === "UZS")!.id
    const spend = (amount: number, id: string): Transaction => ({ id, title: id, amount, type: "expense", category: "education", date: NOW.toISOString(), accountId: account })
    const base = { ...d, transactions: d.transactions.filter((t) => t.category !== "education") }
    const s0 = getBudgetStatuses(base, NOW)
    const s1 = getBudgetStatuses({ ...base, transactions: [...base.transactions, spend(850_000, "a")] }, NOW)
    const s2 = getBudgetStatuses({ ...base, transactions: [...base.transactions, spend(850_000, "a"), spend(10_000, "b")] }, NOW)
    const s3 = getBudgetStatuses({ ...base, transactions: [...base.transactions, spend(850_000, "a"), spend(200_000, "b")] }, NOW)
    const levels = (changes: ReturnType<typeof budgetLevelChanges>) => changes.filter((c) => c.category === "education").map((c) => c.level)
    expect(levels(budgetLevelChanges(s0, s1))).toEqual(["warning"])
    expect(levels(budgetLevelChanges(s1, s2))).toEqual([])
    expect(levels(budgetLevelChanges(s2, s3))).toEqual(["exceeded"])
    expect(s3.categories.find((c) => c.category === "education")).toMatchObject({ spent: 1_050_000, remaining: -50_000, percent: 105 })
  })
})
