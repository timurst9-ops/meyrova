export type Locale = "ru" | "en" | "uz"

export type TaskPriority = "low" | "medium" | "high"
export type TaskCategory = "work" | "personal" | "health" | "learning" | "home"

export interface Task {
  id: string
  title: string
  category: TaskCategory
  priority: TaskPriority
  /** Local calendar date, yyyy-MM-dd */
  dueDate: string
  /** Optional time, HH:mm */
  time?: string
  /** 0–100 */
  progress: number
  completed: boolean
  createdAt: string
  completedAt?: string
}

/** "transfer" moves money between own accounts and is never income or expense. */
export type TransactionType = "income" | "expense" | "transfer"
/** Types a user records as an entry (transfers have their own flow). */
export type EntryType = Exclude<TransactionType, "transfer">
export type IncomeCategory = "salary" | "freelance" | "gift" | "other_income"
export type ExpenseCategory =
  | "food"
  | "transport"
  | "shopping"
  | "utilities"
  | "health"
  | "entertainment"
  | "education"
  | "other_expense"
export type TransactionCategory = IncomeCategory | ExpenseCategory | "transfer"

export type CurrencyCode = "UZS" | "USD" | "EUR"
export type AccountType = "card" | "cash" | "savings" | "wallet"

export interface Account {
  id: string
  name: string
  /** Fictional institution name (demo only — no real bank integration). */
  institution?: string
  type: AccountType
  currency: CurrencyCode
  /**
   * Balance before any recorded transaction. The current balance is always
   * derived: opening + income − expenses ± transfers (see lib/finance.ts).
   */
  openingBalance: number
  createdAt: string
}

/** Monthly spending limit for one expense category, in UZS. */
export interface CategoryBudget {
  category: ExpenseCategory
  limit: number
}

export interface Transaction {
  id: string
  title: string
  /** Always positive, in the currency of the source account */
  amount: number
  type: TransactionType
  category: TransactionCategory
  /** ISO date-time */
  date: string
  /** Source account (for income: the receiving account) */
  accountId: string
  /** Destination account — transfers only */
  toAccountId?: string
}

export type EventCategory = "meeting" | "personal" | "health" | "family"

export interface CalendarEvent {
  id: string
  title: string
  /** ISO date-time of the start */
  start: string
  durationMin: number
  location?: string
  category: EventCategory
}

export type NotificationKind = "task" | "finance" | "event" | "system"

export interface AppNotification {
  id: string
  kind: NotificationKind
  title: string
  body: string
  href: string
  createdAt: string
  read: boolean
}

export interface ChatMessage {
  id: string
  role: "user" | "assistant"
  text: string
  createdAt: string
}

export interface Profile {
  name: string
  email: string
  monthlyBudget: number
}

export interface AppData {
  version: number
  profile: Profile
  tasks: Task[]
  accounts: Account[]
  transactions: Transaction[]
  budgets: CategoryBudget[]
  events: CalendarEvent[]
  notifications: AppNotification[]
  chat: ChatMessage[]
  /** Demo focus minutes per day, keyed by yyyy-MM-dd */
  focus: Record<string, number>
}
