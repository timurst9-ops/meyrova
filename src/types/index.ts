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

export type TransactionType = "income" | "expense"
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
export type TransactionCategory = IncomeCategory | ExpenseCategory

export interface Transaction {
  id: string
  title: string
  /** Always positive, in UZS */
  amount: number
  type: TransactionType
  category: TransactionCategory
  /** ISO date-time */
  date: string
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
  transactions: Transaction[]
  events: CalendarEvent[]
  notifications: AppNotification[]
  chat: ChatMessage[]
  /** Demo focus minutes per day, keyed by yyyy-MM-dd */
  focus: Record<string, number>
}
