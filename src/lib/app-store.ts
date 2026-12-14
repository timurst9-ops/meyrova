import { DATA_VERSION, createDemoData } from "@/data/demo-data"
import { importLegacyAppData, migrateAppData } from "@/data/migrations"
import { createTranslator } from "@/i18n"
import { localeStore } from "@/i18n/locale-store"
import type {
  Account,
  AppData,
  AppNotification,
  CalendarEvent,
  CategoryBudget,
  ChatMessage,
  ExpenseCategory,
  Locale,
  Profile,
  Task,
  Transaction,
} from "@/types"
import {
  budgetLevelChanges,
  getBudgetStatuses,
  openingBalanceFor,
  validateAmount,
  validateTransfer,
  type BudgetStatus,
  type FinanceErrorCode,
} from "./finance"
import { clamp, createId } from "./utils"
import { openIdbRepo } from "./workspace/idb-repo"
import { createMemoryRepo } from "./workspace/memory-repo"
import { browserChannel, createWorkspaceStore, type LegacyImport } from "./workspace/store"

/** Keys of earlier app versions (localStorage), imported once into IndexedDB. */
export const LEGACY_DATA_KEY = "meyrova:data"
export const LEGACY_WORKSPACE_KEY = "meyrova:workspace"

/**
 * Reads data of an earlier version: the Phase 2.0 envelope first (newer),
 * then the original document. Old keys are never deleted.
 */
export function readLegacyData(locale: Locale = localeStore.getSnapshot()): LegacyImport<AppData> | null {
  const at = new Date().toISOString()
  try {
    const envelopeRaw = localStorage.getItem(LEGACY_WORKSPACE_KEY)
    if (envelopeRaw) {
      const env = JSON.parse(envelopeRaw) as { dataVersion?: unknown; data?: unknown }
      if (typeof env.dataVersion === "number") {
        const data = migrateAppData(env.data, env.dataVersion, locale, at)
        if (data) return { data, fromVersion: env.dataVersion, raw: env.data, source: LEGACY_WORKSPACE_KEY }
      }
    }
  } catch {
    // Unreadable envelope: try the original key.
  }
  try {
    const raw = localStorage.getItem(LEGACY_DATA_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    const imported = importLegacyAppData(parsed, locale, at)
    return imported ? { ...imported, raw: parsed, source: LEGACY_DATA_KEY } : null
  } catch {
    return null
  }
}

/**
 * Demo Workspaces of this browser profile, stored in IndexedDB.
 * See lib/workspace/store.ts for the isolation and concurrency rules.
 */
export const appStore = createWorkspaceStore<AppData>({
  dataVersion: DATA_VERSION,
  openRepo: (hooks) => openIdbRepo(hooks),
  fallbackRepo: () => createMemoryRepo(),
  channel: () => browserChannel(),
  createSeed: () => createDemoData(localeStore.getSnapshot()),
  migrate: (data, fromVersion) => migrateAppData(data, fromVersion, localeStore.getSnapshot(), new Date().toISOString()),
  importLegacy: () => readLegacyData(),
  defaultName: (n) => createTranslator(localeStore.getSnapshot())("workspace.defaultName", { n }),
})

/** Identifies the open workspace and its current state (changes on switch/reset). */
export function workspaceToken(): string {
  return appStore.getMeta().current?.token ?? ""
}

/** Applies a change only if the same workspace state is still open. */
function updateIn(token: string, updater: (d: AppData) => AppData) {
  return appStore.set(updater, { token })
}

const update = appStore.set

/* ------------------------------- Tasks ------------------------------- */

export type NewTask = Pick<Task, "title" | "category" | "priority" | "dueDate" | "time">

export function addTask(input: NewTask): Task {
  const task: Task = {
    ...input,
    id: createId("task"),
    progress: 0,
    completed: false,
    createdAt: new Date().toISOString(),
  }
  update((d) => ({ ...d, tasks: [task, ...d.tasks] }))
  return task
}

export function setTaskCompleted(id: string, completed: boolean) {
  update((d) => ({
    ...d,
    tasks: d.tasks.map((t) =>
      t.id === id
        ? {
            ...t,
            completed,
            progress: completed ? 100 : t.progress === 100 ? 0 : t.progress,
            completedAt: completed ? new Date().toISOString() : undefined,
          }
        : t,
    ),
  }))
}

export function setTaskProgress(id: string, value: number) {
  const progress = clamp(Math.round(value), 0, 100)
  update((d) => ({
    ...d,
    tasks: d.tasks.map((t) =>
      t.id === id
        ? {
            ...t,
            progress,
            completed: progress === 100,
            completedAt: progress === 100 ? (t.completedAt ?? new Date().toISOString()) : undefined,
          }
        : t,
    ),
  }))
}

/** Deletes a task and returns a function that restores it (for undo). */
export function deleteTask(id: string): () => void {
  const ws = workspaceToken()
  let removed: { task: Task; index: number } | undefined
  update((d) => {
    const index = d.tasks.findIndex((t) => t.id === id)
    if (index === -1) return d
    removed = { task: d.tasks[index], index }
    return { ...d, tasks: d.tasks.filter((t) => t.id !== id) }
  })
  return () => {
    if (!removed) return
    const { task, index } = removed
    updateIn(ws, (d) => {
      if (d.tasks.some((t) => t.id === task.id)) return d
      const tasks = [...d.tasks]
      tasks.splice(Math.min(index, tasks.length), 0, task)
      return { ...d, tasks }
    })
  }
}

/* ------------------------------ Finance ------------------------------ */

/** Thrown when a finance action is rejected; `code` maps to finance.errors.* */
export class FinanceError extends Error {
  constructor(public code: FinanceErrorCode) {
    super(code)
  }
}

/** Applies a finance change and reports budgets that crossed 80% / 100%. */
function updateWithBudgetCheck(mutate: (d: AppData) => AppData): BudgetStatus[] {
  let alerts: BudgetStatus[] = []
  update((d) => {
    const now = new Date()
    const before = getBudgetStatuses(d, now)
    const next = mutate(d)
    alerts = budgetLevelChanges(before, getBudgetStatuses(next, now))
    return next
  })
  return alerts
}

const byDateDesc = (a: Transaction, b: Transaction) => b.date.localeCompare(a.date)

export type NewTransaction = Omit<Transaction, "id">

export function addTransaction(input: NewTransaction): { tx: Transaction; alerts: BudgetStatus[] } {
  const amountError = validateAmount(input.amount)
  if (amountError) throw new FinanceError(amountError)
  const tx: Transaction = { ...input, id: createId("tx") }
  const alerts = updateWithBudgetCheck((d) => ({ ...d, transactions: [tx, ...d.transactions].sort(byDateDesc) }))
  return { tx, alerts }
}

export function updateTransaction(id: string, patch: Partial<NewTransaction>): BudgetStatus[] {
  if (patch.amount !== undefined) {
    const amountError = validateAmount(patch.amount)
    if (amountError) throw new FinanceError(amountError)
  }
  return updateWithBudgetCheck((d) => {
    if (!d.transactions.some((t) => t.id === id)) throw new FinanceError("notFound")
    return {
      ...d,
      transactions: d.transactions.map((t) => (t.id === id ? { ...t, ...patch, id } : t)).sort(byDateDesc),
    }
  })
}

export function deleteTransaction(id: string): () => void {
  const ws = workspaceToken()
  let removed: Transaction | undefined
  update((d) => {
    removed = d.transactions.find((t) => t.id === id)
    return { ...d, transactions: d.transactions.filter((t) => t.id !== id) }
  })
  return () => {
    if (!removed) return
    const tx = removed
    updateIn(ws, (d) =>
      d.transactions.some((t) => t.id === tx.id) ? d : { ...d, transactions: [tx, ...d.transactions].sort(byDateDesc) },
    )
  }
}

export interface NewTransfer {
  fromAccountId: string
  toAccountId: string
  amount: number
  date: string
  title: string
}

/**
 * Records a transfer as ONE transaction that debits the source and credits
 * the destination, so both balances always change together (atomically).
 * Validation runs against the latest state inside the same update.
 */
export function saveTransfer(input: NewTransfer, editId?: string): Transaction {
  let saved: Transaction | undefined
  update((d) => {
    if (editId && !d.transactions.some((t) => t.id === editId)) throw new FinanceError("notFound")
    const error = validateTransfer(d, { ...input, excludeId: editId })
    if (error) throw new FinanceError(error)
    const tx: Transaction = {
      id: editId ?? createId("tr"),
      title: input.title,
      amount: input.amount,
      type: "transfer",
      category: "transfer",
      date: input.date,
      accountId: input.fromAccountId,
      toAccountId: input.toAccountId,
    }
    saved = tx
    const rest = editId ? d.transactions.filter((t) => t.id !== editId) : d.transactions
    return { ...d, transactions: [tx, ...rest].sort(byDateDesc) }
  })
  return saved!
}

/* ------------------------------ Accounts ----------------------------- */

export interface AccountInput {
  name: string
  institution?: string
  type: Account["type"]
  currency: Account["currency"]
  /** Desired current balance */
  balance: number
}

export function addAccount(input: AccountInput): Account {
  const account: Account = {
    id: createId("acc"),
    name: input.name,
    institution: input.institution,
    type: input.type,
    currency: input.currency,
    openingBalance: input.balance,
    createdAt: new Date().toISOString(),
  }
  update((d) => ({ ...d, accounts: [...d.accounts, account] }))
  return account
}

/** Editing the balance adjusts the opening balance; history stays intact. */
export function updateAccount(id: string, input: AccountInput) {
  update((d) => {
    if (!d.accounts.some((a) => a.id === id)) throw new FinanceError("notFound")
    return {
    ...d,
    accounts: d.accounts.map((a) =>
      a.id === id
        ? {
            ...a,
            name: input.name,
            institution: input.institution,
            type: input.type,
            currency: input.currency,
            openingBalance: openingBalanceFor(id, input.balance, d.transactions),
          }
        : a,
    ),
    }
  })
}

/** Deletes an account together with its transactions; returns an undo. */
export function deleteAccount(id: string): () => void {
  const ws = workspaceToken()
  let snapshot: { account: Account; index: number; transactions: Transaction[] } | undefined
  update((d) => {
    const index = d.accounts.findIndex((a) => a.id === id)
    if (index === -1) return d
    const related = d.transactions.filter((t) => t.accountId === id || t.toAccountId === id)
    snapshot = { account: d.accounts[index], index, transactions: related }
    return {
      ...d,
      accounts: d.accounts.filter((a) => a.id !== id),
      transactions: d.transactions.filter((t) => t.accountId !== id && t.toAccountId !== id),
    }
  })
  return () => {
    if (!snapshot) return
    const { account, index, transactions } = snapshot
    updateIn(ws, (d) => {
      if (d.accounts.some((a) => a.id === account.id)) return d
      const accounts = [...d.accounts]
      accounts.splice(Math.min(index, accounts.length), 0, account)
      const ids = new Set(d.transactions.map((t) => t.id))
      return {
        ...d,
        accounts,
        transactions: [...d.transactions, ...transactions.filter((t) => !ids.has(t.id))].sort(byDateDesc),
      }
    })
  }
}

/* ------------------------------ Budgets ------------------------------ */

export function setMonthlyBudget(limit: number) {
  update((d) => ({ ...d, profile: { ...d.profile, monthlyBudget: Math.max(0, Math.round(limit)) } }))
}

export function setCategoryBudget(category: ExpenseCategory, limit: number) {
  const amountError = validateAmount(limit)
  if (amountError) throw new FinanceError(amountError)
  update((d) => {
    const exists = d.budgets.some((b) => b.category === category)
    const budgets: CategoryBudget[] = exists
      ? d.budgets.map((b) => (b.category === category ? { category, limit } : b))
      : [...d.budgets, { category, limit }]
    return { ...d, budgets }
  })
}

export function removeCategoryBudget(category: ExpenseCategory): () => void {
  const ws = workspaceToken()
  let removed: CategoryBudget | undefined
  update((d) => {
    removed = d.budgets.find((b) => b.category === category)
    return { ...d, budgets: d.budgets.filter((b) => b.category !== category) }
  })
  return () => {
    if (!removed) return
    const budget = removed
    updateIn(ws, (d) => (d.budgets.some((b) => b.category === budget.category) ? d : { ...d, budgets: [...d.budgets, budget] }))
  }
}

/* --------------------------- Notifications --------------------------- */

export function pushNotification(input: Omit<AppNotification, "id" | "createdAt" | "read">) {
  const notification: AppNotification = { ...input, id: createId("notif"), createdAt: new Date().toISOString(), read: false }
  update((d) => ({ ...d, notifications: [notification, ...d.notifications].slice(0, 30) }))
}

/* ------------------------------- Events ------------------------------ */

export type NewEvent = Omit<CalendarEvent, "id">

export function addEvent(input: NewEvent): CalendarEvent {
  const event: CalendarEvent = { ...input, id: createId("event") }
  update((d) => ({ ...d, events: [...d.events, event] }))
  return event
}

export function deleteEvent(id: string): () => void {
  const ws = workspaceToken()
  let removed: CalendarEvent | undefined
  update((d) => {
    removed = d.events.find((e) => e.id === id)
    return { ...d, events: d.events.filter((e) => e.id !== id) }
  })
  return () => {
    if (!removed) return
    const ev = removed
    updateIn(ws, (d) => (d.events.some((e) => e.id === ev.id) ? d : { ...d, events: [...d.events, ev] }))
  }
}

/* --------------------------- Notifications --------------------------- */

export function markNotificationRead(id: string) {
  update((d) => ({
    ...d,
    notifications: d.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
  }))
}

export function markAllNotificationsRead() {
  update((d) => ({ ...d, notifications: d.notifications.map((n) => ({ ...n, read: true })) }))
}

export function clearNotifications() {
  update((d) => ({ ...d, notifications: [] }))
}

/* -------------------------------- Chat ------------------------------- */

export function appendChatMessage(role: ChatMessage["role"], text: string, token?: string): ChatMessage {
  const message: ChatMessage = { id: createId("msg"), role, text, createdAt: new Date().toISOString() }
  const add = (d: AppData) => ({ ...d, chat: [...d.chat, message] })
  if (token) updateIn(token, add)
  else update(add)
  return message
}

export function clearChat() {
  update((d) => ({ ...d, chat: [] }))
}

/* ------------------------------ Profile ------------------------------ */

export function updateProfile(patch: Partial<Profile>) {
  update((d) => ({ ...d, profile: { ...d.profile, ...patch } }))
}

/** Resets only the open workspace; pending undo/replies of its old state are ignored. */
export function resetDemoData(): Promise<boolean> {
  return appStore.reset(createDemoData(localeStore.getSnapshot()))
}

/* ----------------------------- Workspaces ---------------------------- */

export const createWorkspace = (name?: string) => appStore.create(name)
export const switchWorkspace = (id: string) => appStore.switchTo(id)
export const deleteWorkspace = (id: string) => appStore.remove(id)
export const renameWorkspace = (id: string, name: string) => appStore.rename(id, name)
export const listBackups = () => appStore.listBackups()
export const restoreBackup = (key: string) => appStore.restoreBackup(key)
