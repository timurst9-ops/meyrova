/**
 * Single source of truth for every financial calculation in MEYROVA.
 * UI components never sum amounts themselves — they call these helpers so
 * balances, analytics and budgets always agree.
 *
 * Rules:
 * - Account balances are derived: opening balance + income − expenses ± transfers.
 * - Transfers move money between own accounts and are never income or expense.
 * - Analytics and budgets are reported in UZS; other currencies are converted
 *   with fixed demo rates (no live FX data in the prototype).
 */
import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfQuarter,
  endOfWeek,
  endOfYear,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
  startOfYear,
  subMonths,
  subQuarters,
  subWeeks,
  subYears,
} from "date-fns"
import type {
  Account,
  AppData,
  CategoryBudget,
  CurrencyCode,
  ExpenseCategory,
  Transaction,
  TransactionType,
} from "@/types"
import { toDateKey } from "./dates"

/* ------------------------------------------------------------------ */
/* Currency                                                           */
/* ------------------------------------------------------------------ */

export const CURRENCIES: CurrencyCode[] = ["UZS", "USD", "EUR"]
export const BASE_CURRENCY: CurrencyCode = "UZS"

/** Fixed demo exchange rates to UZS. Not live market data. */
export const DEMO_RATES_TO_UZS: Record<CurrencyCode, number> = {
  UZS: 1,
  USD: 12_800,
  EUR: 13_900,
}

export function toUZS(amount: number, currency: CurrencyCode): number {
  return Math.round(amount * DEMO_RATES_TO_UZS[currency])
}

/** Largest amount accepted in forms (guards against typos and overflow). */
export const MAX_AMOUNT = 100_000_000_000

/* ------------------------------------------------------------------ */
/* Accounts                                                           */
/* ------------------------------------------------------------------ */

/** Current balance of every account, in the account's own currency. */
export function accountBalances(accounts: Account[], transactions: Transaction[]): Map<string, number> {
  const balances = new Map(accounts.map((a) => [a.id, a.openingBalance]))
  const bump = (id: string | undefined, delta: number) => {
    if (id && balances.has(id)) balances.set(id, balances.get(id)! + delta)
  }
  for (const tx of transactions) {
    if (tx.type === "income") bump(tx.accountId, tx.amount)
    else if (tx.type === "expense") bump(tx.accountId, -tx.amount)
    else {
      bump(tx.accountId, -tx.amount)
      bump(tx.toAccountId, tx.amount)
    }
  }
  return balances
}

export interface AccountSummary {
  account: Account
  balance: number
  balanceUZS: number
  /** Share of the total balance, 0–100 (0 for negative balances) */
  share: number
  transactionCount: number
}

export function getAccountSummaries(data: Pick<AppData, "accounts" | "transactions">): {
  accounts: AccountSummary[]
  totalUZS: number
} {
  const balances = accountBalances(data.accounts, data.transactions)
  const counts = new Map<string, number>()
  for (const tx of data.transactions) {
    counts.set(tx.accountId, (counts.get(tx.accountId) ?? 0) + 1)
    if (tx.toAccountId) counts.set(tx.toAccountId, (counts.get(tx.toAccountId) ?? 0) + 1)
  }
  const rows = data.accounts.map((account) => {
    const balance = balances.get(account.id) ?? 0
    return { account, balance, balanceUZS: toUZS(balance, account.currency), transactionCount: counts.get(account.id) ?? 0 }
  })
  const totalUZS = rows.reduce((acc, r) => acc + r.balanceUZS, 0)
  const positive = rows.reduce((acc, r) => acc + Math.max(0, r.balanceUZS), 0) || 1
  return {
    accounts: rows.map((r) => ({ ...r, share: Math.round((Math.max(0, r.balanceUZS) / positive) * 100) })),
    totalUZS,
  }
}

/** Opening balance that makes an account show `desiredBalance` today. */
export function openingBalanceFor(accountId: string, desiredBalance: number, transactions: Transaction[]): number {
  const probe: Account = { id: accountId, name: "", type: "card", currency: "UZS", openingBalance: 0, createdAt: "" }
  const flow = accountBalances([probe], transactions).get(accountId) ?? 0
  return desiredBalance - flow
}

/* ------------------------------------------------------------------ */
/* Reporting helpers                                                  */
/* ------------------------------------------------------------------ */

type AccountLookup = Map<string, Account>

export function accountLookup(accounts: Account[]): AccountLookup {
  return new Map(accounts.map((a) => [a.id, a]))
}

/** Transaction amount converted to UZS using its source account currency. */
export function amountUZS(tx: Transaction, lookup: AccountLookup): number {
  return toUZS(tx.amount, lookup.get(tx.accountId)?.currency ?? BASE_CURRENCY)
}

interface Totals {
  income: number
  expenses: number
  byCategory: Map<ExpenseCategory, number>
}

/** Sums income and expenses in UZS. Transfers are ignored by design. */
function totals(transactions: Transaction[], lookup: AccountLookup): Totals {
  const result: Totals = { income: 0, expenses: 0, byCategory: new Map() }
  for (const tx of transactions) {
    if (tx.type === "transfer") continue
    const value = amountUZS(tx, lookup)
    if (tx.type === "income") result.income += value
    else {
      result.expenses += value
      const cat = tx.category as ExpenseCategory
      result.byCategory.set(cat, (result.byCategory.get(cat) ?? 0) + value)
    }
  }
  return result
}

function sortedCategories(map: Map<ExpenseCategory, number>) {
  return [...map.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount)
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

/* ------------------------------------------------------------------ */
/* Month summary (dashboard + finance overview)                       */
/* ------------------------------------------------------------------ */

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

export function getMonthSummary(data: AppData, now: Date): MonthSummary {
  const lookup = accountLookup(data.accounts)
  const current = data.transactions.filter((t) => isSameMonth(new Date(t.date), now))
  const previous = data.transactions.filter((t) => isSameMonth(new Date(t.date), subMonths(now, 1)))
  const cur = totals(current, lookup)
  const prev = totals(previous, lookup)

  const dailyTotals = new Map<string, number>()
  for (const tx of current) {
    if (tx.type !== "expense") continue
    const key = toDateKey(new Date(tx.date))
    dailyTotals.set(key, (dailyTotals.get(key) ?? 0) + amountUZS(tx, lookup))
  }
  const budget = data.profile.monthlyBudget

  return {
    income: cur.income,
    expenses: cur.expenses,
    balance: cur.income - cur.expenses,
    prevIncome: prev.income,
    prevExpenses: prev.expenses,
    savingsRate: cur.income > 0 ? Math.round(((cur.income - cur.expenses) / cur.income) * 100) : 0,
    budgetUsed: budget > 0 ? Math.round((cur.expenses / budget) * 100) : 0,
    byCategory: sortedCategories(cur.byCategory),
    daily: eachDayOfInterval({ start: startOfMonth(now), end: startOfDay(now) }).map((d) => {
      const key = toDateKey(d)
      return { day: key, label: d.getDate(), amount: dailyTotals.get(key) ?? 0 }
    }),
  }
}

/* ------------------------------------------------------------------ */
/* Budgets                                                            */
/* ------------------------------------------------------------------ */

export type BudgetLevel = "ok" | "warning" | "exceeded"
export const BUDGET_WARNING_PERCENT = 80

export function budgetLevel(percent: number): BudgetLevel {
  if (percent >= 100) return "exceeded"
  if (percent >= BUDGET_WARNING_PERCENT) return "warning"
  return "ok"
}

export interface BudgetStatus {
  /** null = overall monthly budget */
  category: ExpenseCategory | null
  limit: number
  spent: number
  remaining: number
  percent: number
  level: BudgetLevel
}

function status(category: ExpenseCategory | null, limit: number, spent: number): BudgetStatus {
  const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0
  return { category, limit, spent, remaining: limit - spent, percent, level: limit > 0 ? budgetLevel(percent) : "ok" }
}

export function getBudgetStatuses(
  data: Pick<AppData, "accounts" | "transactions" | "budgets" | "profile">,
  now: Date,
): { overall: BudgetStatus; categories: BudgetStatus[] } {
  const lookup = accountLookup(data.accounts)
  const month = totals(
    data.transactions.filter((t) => isSameMonth(new Date(t.date), now)),
    lookup,
  )
  return {
    overall: status(null, data.profile.monthlyBudget, month.expenses),
    categories: data.budgets
      .map((b: CategoryBudget) => status(b.category, b.limit, month.byCategory.get(b.category) ?? 0))
      .sort((a, b) => b.percent - a.percent),
  }
}

/** Budgets that crossed into a worse level between two snapshots. */
export function budgetLevelChanges(
  before: ReturnType<typeof getBudgetStatuses>,
  after: ReturnType<typeof getBudgetStatuses>,
): BudgetStatus[] {
  const rank: Record<BudgetLevel, number> = { ok: 0, warning: 1, exceeded: 2 }
  const prevByKey = new Map([before.overall, ...before.categories].map((s) => [s.category ?? "overall", s]))
  return [after.overall, ...after.categories].filter((s) => {
    const prev = prevByKey.get(s.category ?? "overall")
    return s.level !== "ok" && (!prev || rank[s.level] > rank[prev.level])
  })
}

/* ------------------------------------------------------------------ */
/* Analytics by period                                                */
/* ------------------------------------------------------------------ */

export type AnalyticsPeriod = "week" | "month" | "quarter" | "year"
export const ANALYTICS_PERIODS: AnalyticsPeriod[] = ["week", "month", "quarter", "year"]

interface Range {
  start: Date
  end: Date
}

export function periodRange(period: AnalyticsPeriod, now: Date): { current: Range; previous: Range } {
  const opts = { weekStartsOn: 1 as const }
  switch (period) {
    case "week": {
      const start = startOfWeek(now, opts)
      const prev = subWeeks(start, 1)
      return { current: { start, end: endOfWeek(now, opts) }, previous: { start: prev, end: endOfWeek(prev, opts) } }
    }
    case "month": {
      const start = startOfMonth(now)
      const prev = subMonths(start, 1)
      return { current: { start, end: endOfMonth(now) }, previous: { start: prev, end: endOfMonth(prev) } }
    }
    case "quarter": {
      const start = startOfQuarter(now)
      const prev = subQuarters(start, 1)
      return { current: { start, end: endOfQuarter(now) }, previous: { start: prev, end: endOfQuarter(prev) } }
    }
    case "year": {
      const start = startOfYear(now)
      const prev = subYears(start, 1)
      return { current: { start, end: endOfYear(now) }, previous: { start: prev, end: endOfYear(prev) } }
    }
  }
}

type BucketUnit = "day" | "week" | "month"
const BUCKET_UNIT: Record<AnalyticsPeriod, BucketUnit> = { week: "day", month: "day", quarter: "week", year: "month" }

function bucketStarts(range: Range, unit: BucketUnit): Date[] {
  const starts: Date[] = []
  const step = unit === "day" ? addDays : unit === "week" ? addWeeks : addMonths
  let cursor = unit === "week" ? startOfWeek(range.start, { weekStartsOn: 1 }) : range.start
  while (cursor <= range.end) {
    starts.push(cursor)
    cursor = step(cursor, 1)
  }
  return starts
}

function bucketIndex(date: Date, starts: Date[]): number {
  for (let i = starts.length - 1; i >= 0; i--) if (date >= starts[i]) return i
  return -1
}

export interface PeriodAnalytics {
  period: AnalyticsPeriod
  unit: BucketUnit
  range: Range
  income: number
  expenses: number
  net: number
  savingsRate: number
  prevIncome: number
  prevExpenses: number
  byCategory: { category: ExpenseCategory; amount: number }[]
  /** Income vs expenses per bucket */
  cashflow: { start: Date; income: number; expenses: number; future: boolean }[]
  /** Cumulative spending, current vs previous period, aligned by bucket index */
  trend: { index: number; start: Date; current: number | null; previous: number }[]
}

export function getPeriodAnalytics(data: Pick<AppData, "accounts" | "transactions">, period: AnalyticsPeriod, now: Date): PeriodAnalytics {
  const lookup = accountLookup(data.accounts)
  const { current, previous } = periodRange(period, now)
  const unit = BUCKET_UNIT[period]
  const inRange = (t: Transaction, r: Range) => {
    const d = new Date(t.date)
    return d >= r.start && d <= r.end
  }
  const curTx = data.transactions.filter((t) => inRange(t, current))
  const prevTx = data.transactions.filter((t) => inRange(t, previous))
  const cur = totals(curTx, lookup)
  const prev = totals(prevTx, lookup)

  const curStarts = bucketStarts(current, unit)
  const prevStarts = bucketStarts(previous, unit)
  const cashflow = curStarts.map((start) => ({ start, income: 0, expenses: 0, future: start > now }))
  const curSpend = curStarts.map(() => 0)
  const prevSpend = prevStarts.map(() => 0)

  for (const tx of curTx) {
    if (tx.type === "transfer") continue
    const i = bucketIndex(new Date(tx.date), curStarts)
    if (i < 0) continue
    const value = amountUZS(tx, lookup)
    if (tx.type === "income") cashflow[i].income += value
    else {
      cashflow[i].expenses += value
      curSpend[i] += value
    }
  }
  for (const tx of prevTx) {
    if (tx.type !== "expense") continue
    const i = bucketIndex(new Date(tx.date), prevStarts)
    if (i >= 0) prevSpend[i] += amountUZS(tx, lookup)
  }

  const length = Math.max(curStarts.length, prevStarts.length)
  let runCur = 0
  let runPrev = 0
  const trend = Array.from({ length }, (_, index) => {
    runCur += curSpend[index] ?? 0
    runPrev += prevSpend[index] ?? 0
    const start = curStarts[index] ?? addDays(curStarts[curStarts.length - 1], index - curStarts.length + 1)
    return { index, start, current: curStarts[index] && curStarts[index] <= now ? runCur : null, previous: runPrev }
  })

  return {
    period,
    unit,
    range: current,
    income: cur.income,
    expenses: cur.expenses,
    net: cur.income - cur.expenses,
    savingsRate: cur.income > 0 ? Math.round(((cur.income - cur.expenses) / cur.income) * 100) : 0,
    prevIncome: prev.income,
    prevExpenses: prev.expenses,
    byCategory: sortedCategories(cur.byCategory),
    cashflow,
    trend,
  }
}

/* ------------------------------------------------------------------ */
/* Transaction search & filters                                       */
/* ------------------------------------------------------------------ */

export interface TransactionFilters {
  query: string
  type: "all" | TransactionType
  category: "all" | Transaction["category"]
  accountId: "all" | string
  /** yyyy-MM-dd, inclusive */
  from: string
  to: string
}

export const EMPTY_FILTERS: TransactionFilters = { query: "", type: "all", category: "all", accountId: "all", from: "", to: "" }

export function filterTransactions(transactions: Transaction[], f: TransactionFilters): Transaction[] {
  const q = f.query.trim().toLocaleLowerCase()
  return transactions.filter((tx) => {
    if (f.type !== "all" && tx.type !== f.type) return false
    if (f.category !== "all" && tx.category !== f.category) return false
    if (f.accountId !== "all" && tx.accountId !== f.accountId && tx.toAccountId !== f.accountId) return false
    const key = toDateKey(new Date(tx.date))
    if (f.from && key < f.from) return false
    if (f.to && key > f.to) return false
    if (q && !tx.title.toLocaleLowerCase().includes(q)) return false
    return true
  })
}

export function hasActiveFilters(f: TransactionFilters): boolean {
  return Object.entries(f).some(([k, v]) => v !== EMPTY_FILTERS[k as keyof TransactionFilters])
}

/** Income/expense totals (UZS) of any list — used for filtered views. */
export function sumTransactions(transactions: Transaction[], accounts: Account[]): { income: number; expenses: number } {
  const { income, expenses } = totals(transactions, accountLookup(accounts))
  return { income, expenses }
}

/** Days in the analytics range that have passed (for averages). */
export function elapsedDays(range: Range, now: Date): number {
  return Math.max(1, differenceInCalendarDays(now < range.end ? now : range.end, range.start) + 1)
}

/* ------------------------------------------------------------------ */
/* Validation (shared by forms and store actions)                     */
/* ------------------------------------------------------------------ */

export type FinanceErrorCode =
  | "amountRequired"
  | "amountTooLarge"
  | "accountRequired"
  | "sameAccount"
  | "currencyMismatch"
  | "insufficientFunds"
  | "notFound"

export function validateAmount(amount: number): FinanceErrorCode | null {
  if (!Number.isFinite(amount) || amount <= 0) return "amountRequired"
  if (amount > MAX_AMOUNT) return "amountTooLarge"
  return null
}

export interface TransferInput {
  fromAccountId: string
  toAccountId: string
  amount: number
  /** Ignore this transaction when checking funds (editing an existing transfer) */
  excludeId?: string
}

export function validateTransfer(data: Pick<AppData, "accounts" | "transactions">, input: TransferInput): FinanceErrorCode | null {
  const amountError = validateAmount(input.amount)
  if (amountError) return amountError
  const from = data.accounts.find((a) => a.id === input.fromAccountId)
  const to = data.accounts.find((a) => a.id === input.toAccountId)
  if (!from || !to) return "accountRequired"
  if (from.id === to.id) return "sameAccount"
  if (from.currency !== to.currency) return "currencyMismatch"
  const txs = input.excludeId ? data.transactions.filter((t) => t.id !== input.excludeId) : data.transactions
  const available = accountBalances(data.accounts, txs).get(from.id) ?? 0
  if (input.amount > available) return "insufficientFunds"
  return null
}
