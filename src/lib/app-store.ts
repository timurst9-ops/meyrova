import { DATA_VERSION, createDemoData } from "@/data/demo-data"
import { localeStore } from "@/i18n/locale-store"
import type {
  Account,
  AppData,
  AppNotification,
  CalendarEvent,
  CategoryBudget,
  ChatMessage,
  ExpenseCategory,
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
import { createPersistentStore } from "./persistent-store"
import { clamp, createId } from "./utils"

function hasCoreShape(d: Partial<AppData>): boolean {
  return (
    Array.isArray(d.tasks) &&
    Array.isArray(d.transactions) &&
    Array.isArray(d.events) &&
    Array.isArray(d.notifications) &&
    Array.isArray(d.chat) &&
    typeof d.profile === "object"
  )
}

/**
 * Upgrades data saved by older versions instead of wiping it.
 * v1 → v2: adds accounts and budgets; existing transactions go to one card.
 */
function migrateData(raw: unknown): AppData | null {
  if (!raw || typeof raw !== "object") return null
  const d = raw as Partial<AppData> & { version?: number }
  if (!hasCoreShape(d)) return null
  if (d.version === DATA_VERSION && Array.isArray(d.accounts) && Array.isArray(d.budgets)) return d as AppData
  if (d.version === 1) {
    const accountId = "acc_main"
    const account: Account = {
      id: accountId,
      name: { ru: "Основная карта", en: "Main card", uz: "Asosiy karta" }[localeStore.getSnapshot()],
      type: "card",
      currency: "UZS",
      openingBalance: 0,
      createdAt: new Date().toISOString(),
    }
    return {
      ...(d as AppData),
      version: DATA_VERSION,
      accounts: [account],
      budgets: [],
      transactions: (d.transactions ?? []).map((t) => ({ ...t, accountId: t.accountId ?? accountId })),
    }
  }
  return null
}

export const appStore = createPersistentStore<AppData>({
  key: "meyrova:data",
  createInitial: () => createDemoData(localeStore.getSnapshot()),
  parse: migrateData,
})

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
    update((d) => {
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
  return updateWithBudgetCheck((d) => ({
    ...d,
    transactions: d.transactions.map((t) => (t.id === id ? { ...t, ...patch, id } : t)).sort(byDateDesc),
  }))
}

export function deleteTransaction(id: string): () => void {
  let removed: Transaction | undefined
  update((d) => {
    removed = d.transactions.find((t) => t.id === id)
    return { ...d, transactions: d.transactions.filter((t) => t.id !== id) }
  })
  return () => {
    if (!removed) return
    const tx = removed
    update((d) =>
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
  update((d) => ({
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
  }))
}

/** Deletes an account together with its transactions; returns an undo. */
export function deleteAccount(id: string): () => void {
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
    update((d) => {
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
  let removed: CategoryBudget | undefined
  update((d) => {
    removed = d.budgets.find((b) => b.category === category)
    return { ...d, budgets: d.budgets.filter((b) => b.category !== category) }
  })
  return () => {
    if (!removed) return
    const budget = removed
    update((d) => (d.budgets.some((b) => b.category === budget.category) ? d : { ...d, budgets: [...d.budgets, budget] }))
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
  let removed: CalendarEvent | undefined
  update((d) => {
    removed = d.events.find((e) => e.id === id)
    return { ...d, events: d.events.filter((e) => e.id !== id) }
  })
  return () => {
    if (!removed) return
    const ev = removed
    update((d) => (d.events.some((e) => e.id === ev.id) ? d : { ...d, events: [...d.events, ev] }))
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

export function appendChatMessage(role: ChatMessage["role"], text: string): ChatMessage {
  const message: ChatMessage = { id: createId("msg"), role, text, createdAt: new Date().toISOString() }
  update((d) => ({ ...d, chat: [...d.chat, message] }))
  return message
}

export function clearChat() {
  update((d) => ({ ...d, chat: [] }))
}

/* ------------------------------ Profile ------------------------------ */

export function updateProfile(patch: Partial<Profile>) {
  update((d) => ({ ...d, profile: { ...d.profile, ...patch } }))
}

export function resetDemoData() {
  appStore.replace(createDemoData(localeStore.getSnapshot()))
}
