import { beforeEach, describe, expect, it, vi } from "vitest"
import { MemoryStorage } from "@/test/memory-storage"

/*
 * app-store creates its workspace store at import time, so each test loads a
 * fresh module graph on top of a fresh localStorage.
 */
let storage: MemoryStorage

async function loadStore() {
  vi.resetModules()
  return import("./app-store")
}

beforeEach(() => {
  storage = new MemoryStorage()
  vi.stubGlobal("localStorage", storage)
  Object.defineProperty(window, "localStorage", { value: storage, configurable: true })
})

describe("app-store actions", () => {
  it("rejects editing a transaction that no longer exists", async () => {
    const s = await loadStore()
    s.appStore.getSnapshot()
    expect(() => s.updateTransaction("missing", { amount: 1000 })).toThrow(expect.objectContaining({ code: "notFound" }))
  })

  it("rejects editing a deleted account and an unknown transfer", async () => {
    const s = await loadStore()
    const data = s.appStore.getSnapshot()
    expect(() => s.updateAccount("missing", { name: "X", type: "card", currency: "UZS", balance: 0 })).toThrow(
      expect.objectContaining({ code: "notFound" }),
    )
    const [from, to] = data.accounts
    expect(() =>
      s.saveTransfer({ fromAccountId: from.id, toAccountId: to.id, amount: 1, date: new Date().toISOString(), title: "t" }, "missing"),
    ).toThrow(expect.objectContaining({ code: "notFound" }))
  })

  it("undo after a demo reset does not leak old items into the new workspace", async () => {
    const s = await loadStore()
    const task = s.addTask({ title: "Mine", category: "work", priority: "low", dueDate: "2026-12-15" })
    const undo = s.deleteTask(task.id)
    s.resetDemoData()
    undo()
    expect(s.appStore.getSnapshot().tasks.some((t) => t.id === task.id)).toBe(false)
  })

  it("undo works within the same workspace", async () => {
    const s = await loadStore()
    const task = s.addTask({ title: "Mine", category: "work", priority: "low", dueDate: "2026-12-15" })
    const undo = s.deleteTask(task.id)
    undo()
    expect(s.appStore.getSnapshot().tasks.some((t) => t.id === task.id)).toBe(true)
  })

  it("drops a delayed assistant reply after a reset", async () => {
    const s = await loadStore()
    const ws = s.currentWorkspaceId()
    s.appendChatMessage("user", "question", ws)
    s.resetDemoData()
    s.appendChatMessage("assistant", "late reply", ws)
    expect(s.appStore.getSnapshot().chat).toEqual([])
  })

  it("keeps account balances consistent after a transfer and an expense", async () => {
    const s = await loadStore()
    const { accountBalances } = await import("./finance")
    const data = s.appStore.getSnapshot()
    const card = data.accounts.find((a) => a.type === "card")!
    const cash = data.accounts.find((a) => a.type === "cash")!
    const before = accountBalances(data.accounts, data.transactions)

    s.saveTransfer({ fromAccountId: card.id, toAccountId: cash.id, amount: 100_000, date: new Date().toISOString(), title: "t" })
    s.addTransaction({ title: "Lunch", amount: 50_000, type: "expense", category: "food", date: new Date().toISOString(), accountId: cash.id })

    const after = s.appStore.getSnapshot()
    const balances = accountBalances(after.accounts, after.transactions)
    expect(balances.get(card.id)).toBe(before.get(card.id)! - 100_000)
    expect(balances.get(cash.id)).toBe(before.get(cash.id)! + 100_000 - 50_000)
  })

  it("rejects a transfer larger than the available balance", async () => {
    const s = await loadStore()
    const data = s.appStore.getSnapshot()
    const cash = data.accounts.find((a) => a.type === "cash")!
    const card = data.accounts.find((a) => a.type === "card")!
    expect(() =>
      s.saveTransfer({ fromAccountId: cash.id, toAccountId: card.id, amount: 10_000_000_000, date: new Date().toISOString(), title: "t" }),
    ).toThrow(expect.objectContaining({ code: "insufficientFunds" }))
  })
})
