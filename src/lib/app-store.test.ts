import { beforeEach, describe, expect, it, vi } from "vitest"
import type { AppData } from "@/types"

/*
 * jsdom has no IndexedDB, so app-store falls back to its in-memory repository
 * (same transactional rules). Each test loads a fresh module graph.
 */
async function loadStore() {
  vi.resetModules()
  const s = await import("./app-store")
  await s.appStore.start()
  await s.appStore.idle()
  return s
}

const snapshot = (s: Awaited<ReturnType<typeof loadStore>>): AppData => s.appStore.getSnapshot()!

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.stubGlobal("BroadcastChannel", undefined)
})

describe("app-store", () => {
  it("falls back to a non-persistent store when IndexedDB is unavailable", async () => {
    const s = await loadStore()
    expect(s.appStore.getMeta()).toMatchObject({ status: "ready", issue: "notPersistent" })
    expect(s.appStore.getMeta().current?.name).toMatch(/^(Демо-пространство|Demo workspace|Demo makon) 1$/)
  })

  it("imports the original meyrova:data document and keeps the old key", async () => {
    const { createDemoData } = await import("@/data/demo-data")
    const legacy = { ...createDemoData("ru"), profile: { ...createDemoData("ru").profile, name: "Тимур" } }
    localStorage.setItem("meyrova:data", JSON.stringify(legacy))
    const s = await loadStore()
    expect(snapshot(s).profile.name).toBe("Тимур")
    expect(snapshot(s).tasks).toEqual(legacy.tasks)
    expect(localStorage.getItem("meyrova:data")).not.toBeNull()
  })

  it("prefers the Phase 2.0 envelope over the original key", async () => {
    const { createDemoData } = await import("@/data/demo-data")
    const data = createDemoData("ru")
    localStorage.setItem("meyrova:data", JSON.stringify({ ...data, profile: { ...data.profile, name: "Old" } }))
    localStorage.setItem("meyrova:workspace", JSON.stringify({ dataVersion: 2, data: { ...data, profile: { ...data.profile, name: "Newer" } } }))
    const s = await loadStore()
    expect(snapshot(s).profile.name).toBe("Newer")
  })

  it("rejects editing a transaction or account that no longer exists", async () => {
    const s = await loadStore()
    expect(() => s.updateTransaction("missing", { amount: 1000 })).toThrow(expect.objectContaining({ code: "notFound" }))
    expect(() => s.updateAccount("missing", { name: "X", type: "card", currency: "UZS", balance: 0 })).toThrow(
      expect.objectContaining({ code: "notFound" }),
    )
    const [from, to] = snapshot(s).accounts
    expect(() =>
      s.saveTransfer({ fromAccountId: from.id, toAccountId: to.id, amount: 1, date: new Date().toISOString(), title: "t" }, "missing"),
    ).toThrow(expect.objectContaining({ code: "notFound" }))
  })

  it("undo works in the same workspace state but not after a reset", async () => {
    const s = await loadStore()
    const task = s.addTask({ title: "Mine", category: "work", priority: "low", dueDate: "2026-12-15" })
    s.deleteTask(task.id)()
    expect(snapshot(s).tasks.some((t) => t.id === task.id)).toBe(true)

    const undo = s.deleteTask(task.id)
    await s.resetDemoData()
    undo()
    await s.appStore.idle()
    expect(snapshot(s).tasks.some((t) => t.id === task.id)).toBe(false)
  })

  it("drops a delayed assistant reply after switching workspaces", async () => {
    const s = await loadStore()
    const token = s.workspaceToken()
    s.appendChatMessage("user", "question", token)
    await s.createWorkspace("Other")
    s.appendChatMessage("assistant", "late reply", token)
    await s.appStore.idle()
    expect(snapshot(s).chat).toEqual([])
  })

  it("keeps account balances consistent after a transfer and an expense", async () => {
    const s = await loadStore()
    const { accountBalances } = await import("./finance")
    const data = snapshot(s)
    const card = data.accounts.find((a) => a.type === "card")!
    const cash = data.accounts.find((a) => a.type === "cash")!
    const before = accountBalances(data.accounts, data.transactions)

    s.saveTransfer({ fromAccountId: card.id, toAccountId: cash.id, amount: 100_000, date: new Date().toISOString(), title: "t" })
    s.addTransaction({ title: "Lunch", amount: 50_000, type: "expense", category: "food", date: new Date().toISOString(), accountId: cash.id })
    await s.appStore.idle()

    const after = snapshot(s)
    const balances = accountBalances(after.accounts, after.transactions)
    expect(balances.get(card.id)).toBe(before.get(card.id)! - 100_000)
    expect(balances.get(cash.id)).toBe(before.get(cash.id)! + 100_000 - 50_000)
  })

  it("rejects a transfer larger than the available balance", async () => {
    const s = await loadStore()
    const data = snapshot(s)
    const cash = data.accounts.find((a) => a.type === "cash")!
    const card = data.accounts.find((a) => a.type === "card")!
    expect(() =>
      s.saveTransfer({ fromAccountId: cash.id, toAccountId: card.id, amount: 10_000_000_000, date: new Date().toISOString(), title: "t" }),
    ).toThrow(expect.objectContaining({ code: "insufficientFunds" }))
  })
})
