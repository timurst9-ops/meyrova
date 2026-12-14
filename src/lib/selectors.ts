import {
  addMinutes,
  differenceInCalendarDays,
  eachDayOfInterval,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from "date-fns"
import type {
  AppData,
  CalendarEvent,
  ExpenseCategory,
  Task,
  TaskPriority,
  Transaction,
} from "@/types"
import { combineDateTime, fromDateKey, toDateKey } from "./dates"

const PRIORITY_WEIGHT: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 }

/** Sort: open first, then by time, then by priority. */
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1
    if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate)
    const at = a.time ?? "99:99"
    const bt = b.time ?? "99:99"
    if (at !== bt) return at.localeCompare(bt)
    return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
  })
}

export function isOverdue(task: Task, now: Date): boolean {
  return !task.completed && task.dueDate < toDateKey(now)
}

/** Today's tasks plus open overdue ones (they still need attention today). */
export function getTodayTasks(tasks: Task[], now: Date): Task[] {
  const today = toDateKey(now)
  return sortTasks(tasks.filter((t) => t.dueDate === today || (t.dueDate < today && !t.completed)))
}

export type TaskFilter = "today" | "upcoming" | "completed" | "all"

export function filterTasks(tasks: Task[], filter: TaskFilter, now: Date): Task[] {
  const today = toDateKey(now)
  switch (filter) {
    case "today":
      return getTodayTasks(tasks, now)
    case "upcoming":
      return sortTasks(tasks.filter((t) => t.dueDate > today && !t.completed))
    case "completed":
      return [...tasks]
        .filter((t) => t.completed)
        .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))
    case "all":
      return sortTasks(tasks)
  }
}

export interface DailyProgress {
  total: number
  done: number
  percent: number
}

export function getDailyProgress(tasks: Task[], now: Date): DailyProgress {
  const today = getTodayTasks(tasks, now)
  if (today.length === 0) return { total: 0, done: 0, percent: 0 }
  const sum = today.reduce((acc, t) => acc + (t.completed ? 100 : t.progress), 0)
  return {
    total: today.length,
    done: today.filter((t) => t.completed).length,
    percent: Math.round(sum / today.length),
  }
}

/* ------------------------------- Events ------------------------------ */

export function eventStart(event: CalendarEvent): Date {
  return new Date(event.start)
}

export function getUpcomingEvents(events: CalendarEvent[], now: Date, limit?: number): CalendarEvent[] {
  const upcoming = events
    .filter((e) => addMinutes(eventStart(e), e.durationMin) >= now)
    .sort((a, b) => a.start.localeCompare(b.start))
  return limit ? upcoming.slice(0, limit) : upcoming
}

export function getTodayEvents(events: CalendarEvent[], now: Date): CalendarEvent[] {
  const key = toDateKey(now)
  return getUpcomingEvents(events, now).filter((e) => toDateKey(eventStart(e)) === key)
}

/** Groups events by local day key, preserving order. */
export function groupEventsByDay(events: CalendarEvent[]): [string, CalendarEvent[]][] {
  const groups = new Map<string, CalendarEvent[]>()
  for (const event of events) {
    const key = toDateKey(eventStart(event))
    groups.set(key, [...(groups.get(key) ?? []), event])
  }
  return [...groups.entries()]
}

/* ------------------------------- Finance ----------------------------- */

export interface MonthSummary {
  income: number
  expenses: number
  balance: number
  prevIncome: number
  prevExpenses: number
  savingsRate: number
  budgetUsed: number
  byCategory: { category: ExpenseCategory; amount: number }[]
  daily: { day: string; label: number; amount: number }[]
}

function sumBy(list: Transaction[], type: Transaction["type"]) {
  return list.filter((t) => t.type === type).reduce((acc, t) => acc + t.amount, 0)
}

export function getMonthSummary(transactions: Transaction[], now: Date, budget: number): MonthSummary {
  const prevMonth = subMonths(now, 1)
  const current = transactions.filter((t) => isSameMonth(new Date(t.date), now))
  const previous = transactions.filter((t) => isSameMonth(new Date(t.date), prevMonth))

  const income = sumBy(current, "income")
  const expenses = sumBy(current, "expense")

  const categoryTotals = new Map<ExpenseCategory, number>()
  for (const t of current) {
    if (t.type !== "expense") continue
    const cat = t.category as ExpenseCategory
    categoryTotals.set(cat, (categoryTotals.get(cat) ?? 0) + t.amount)
  }

  const dailyTotals = new Map<string, number>()
  for (const t of current) {
    if (t.type !== "expense") continue
    const key = toDateKey(new Date(t.date))
    dailyTotals.set(key, (dailyTotals.get(key) ?? 0) + t.amount)
  }
  const daily = eachDayOfInterval({ start: startOfMonth(now), end: startOfDay(now) }).map((d) => {
    const key = toDateKey(d)
    return { day: key, label: d.getDate(), amount: dailyTotals.get(key) ?? 0 }
  })

  return {
    income,
    expenses,
    balance: income - expenses,
    prevIncome: sumBy(previous, "income"),
    prevExpenses: sumBy(previous, "expense"),
    savingsRate: income > 0 ? Math.round(((income - expenses) / income) * 100) : 0,
    budgetUsed: budget > 0 ? Math.round((expenses / budget) * 100) : 0,
    byCategory: [...categoryTotals.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount),
    daily,
  }
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

/* ---------------------------- Productivity --------------------------- */

export interface ProductivityStats {
  completedThisWeek: number
  completionRate: number
  focusMinutesToday: number
  streak: number
  last7: { day: string; date: Date; count: number }[]
}

export function getProductivityStats(data: AppData, now: Date): ProductivityStats {
  const completionDays = data.tasks
    .filter((t) => t.completed && t.completedAt)
    .map((t) => toDateKey(new Date(t.completedAt!)))

  const countByDay = new Map<string, number>()
  for (const key of completionDays) countByDay.set(key, (countByDay.get(key) ?? 0) + 1)

  const weekStart = startOfWeek(now, { weekStartsOn: 1 })
  const completedThisWeek = data.tasks.filter(
    (t) => t.completed && t.completedAt && new Date(t.completedAt) >= weekStart,
  ).length

  const todayKey = toDateKey(now)
  const due = data.tasks.filter((t) => t.dueDate <= todayKey)
  const completionRate = due.length ? Math.round((due.filter((t) => t.completed).length / due.length) * 100) : 0

  // Streak: consecutive days with ≥1 completion, ending today (or yesterday if nothing yet today).
  let streak = 0
  let cursor = countByDay.has(todayKey) ? now : subDays(now, 1)
  while (countByDay.has(toDateKey(cursor))) {
    streak += 1
    cursor = subDays(cursor, 1)
  }

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const date = subDays(startOfDay(now), 6 - i)
    const key = toDateKey(date)
    return { day: key, date, count: countByDay.get(key) ?? 0 }
  })

  return {
    completedThisWeek,
    completionRate,
    focusMinutesToday: data.focus[todayKey] ?? 0,
    streak,
    last7,
  }
}

/** Days between today and the task's due date (negative = overdue). */
export function daysUntil(dateKey: string, now: Date): number {
  return differenceInCalendarDays(fromDateKey(dateKey), now)
}

export function taskDateTime(task: Task): Date {
  return combineDateTime(task.dueDate, task.time)
}
