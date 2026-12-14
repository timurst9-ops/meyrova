import { DATA_VERSION, createDemoData } from "@/data/demo-data"
import { localeStore } from "@/i18n/locale-store"
import type {
  AppData,
  CalendarEvent,
  ChatMessage,
  Profile,
  Task,
  Transaction,
} from "@/types"
import { createPersistentStore } from "./persistent-store"
import { clamp, createId } from "./utils"

function isAppData(raw: unknown): raw is AppData {
  if (!raw || typeof raw !== "object") return false
  const d = raw as Partial<AppData>
  return (
    d.version === DATA_VERSION &&
    Array.isArray(d.tasks) &&
    Array.isArray(d.transactions) &&
    Array.isArray(d.events) &&
    Array.isArray(d.notifications) &&
    Array.isArray(d.chat) &&
    typeof d.profile === "object"
  )
}

export const appStore = createPersistentStore<AppData>({
  key: "meyrova:data",
  createInitial: () => createDemoData(localeStore.getSnapshot()),
  parse: (raw) => (isAppData(raw) ? raw : null),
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

/* ---------------------------- Transactions --------------------------- */

export type NewTransaction = Omit<Transaction, "id">

export function addTransaction(input: NewTransaction): Transaction {
  const tx: Transaction = { ...input, id: createId("tx") }
  update((d) => ({
    ...d,
    transactions: [tx, ...d.transactions].sort((a, b) => b.date.localeCompare(a.date)),
  }))
  return tx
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
      d.transactions.some((t) => t.id === tx.id)
        ? d
        : { ...d, transactions: [tx, ...d.transactions].sort((a, b) => b.date.localeCompare(a.date)) },
    )
  }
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
