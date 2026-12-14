import {
  ArrowLeftRight,
  Banknote,
  BookOpen,
  Briefcase,
  Car,
  Coins,
  CreditCard,
  Film,
  Gift,
  GraduationCap,
  Heart,
  House,
  Landmark,
  Laptop,
  Package,
  Pill,
  ShoppingBag,
  User,
  Users,
  Utensils,
  Video,
  Wallet,
  Zap,
  Smartphone,
  type LucideIcon,
} from "lucide-react"
import type {
  AccountType,
  EntryType,
  EventCategory,
  ExpenseCategory,
  IncomeCategory,
  TaskCategory,
  TaskPriority,
  TransactionCategory,
} from "@/types"

export const TASK_CATEGORIES: TaskCategory[] = ["work", "personal", "health", "learning", "home"]
export const TASK_PRIORITIES: TaskPriority[] = ["high", "medium", "low"]
export const EVENT_CATEGORIES: EventCategory[] = ["meeting", "personal", "health", "family"]
export const INCOME_CATEGORIES: IncomeCategory[] = ["salary", "freelance", "gift", "other_income"]
export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "food",
  "transport",
  "shopping",
  "utilities",
  "health",
  "entertainment",
  "education",
  "other_expense",
]

export function categoriesFor(type: EntryType): TransactionCategory[] {
  return type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
}

/** Tailwind classes for soft tinted chips. Kept literal so Tailwind can see them. */
export const TASK_CATEGORY_STYLE: Record<TaskCategory, { icon: LucideIcon; className: string }> = {
  work: { icon: Briefcase, className: "bg-chart-1/12 text-chart-1" },
  personal: { icon: User, className: "bg-chart-2/15 text-chart-2" },
  health: { icon: Heart, className: "bg-chart-5/12 text-chart-5" },
  learning: { icon: GraduationCap, className: "bg-chart-4/15 text-chart-4" },
  home: { icon: House, className: "bg-chart-3/12 text-chart-3" },
}

export const PRIORITY_STYLE: Record<TaskPriority, string> = {
  high: "bg-destructive",
  medium: "bg-warning",
  low: "bg-muted-foreground/40",
}

export const EVENT_CATEGORY_STYLE: Record<EventCategory, { icon: LucideIcon; bar: string; chip: string }> = {
  meeting: { icon: Video, bar: "bg-chart-1", chip: "bg-chart-1/12 text-chart-1" },
  personal: { icon: User, bar: "bg-chart-2", chip: "bg-chart-2/15 text-chart-2" },
  health: { icon: Heart, bar: "bg-chart-5", chip: "bg-chart-5/12 text-chart-5" },
  family: { icon: Users, bar: "bg-chart-3", chip: "bg-chart-3/12 text-chart-3" },
}

export const TRANSACTION_CATEGORY_STYLE: Record<TransactionCategory, { icon: LucideIcon; color: string }> = {
  salary: { icon: Banknote, color: "var(--chart-3)" },
  freelance: { icon: Laptop, color: "var(--chart-3)" },
  gift: { icon: Gift, color: "var(--chart-3)" },
  other_income: { icon: Coins, color: "var(--chart-3)" },
  food: { icon: Utensils, color: "var(--chart-4)" },
  transport: { icon: Car, color: "var(--chart-1)" },
  shopping: { icon: ShoppingBag, color: "var(--chart-2)" },
  utilities: { icon: Zap, color: "var(--chart-3)" },
  health: { icon: Pill, color: "var(--chart-5)" },
  entertainment: { icon: Film, color: "var(--chart-2)" },
  education: { icon: BookOpen, color: "var(--chart-4)" },
  other_expense: { icon: Package, color: "var(--muted-foreground)" },
  transfer: { icon: ArrowLeftRight, color: "var(--chart-1)" },
}

export const ACCOUNT_TYPES: AccountType[] = ["card", "cash", "savings", "wallet"]

export const ACCOUNT_TYPE_STYLE: Record<AccountType, { icon: LucideIcon; color: string }> = {
  card: { icon: CreditCard, color: "var(--chart-1)" },
  cash: { icon: Wallet, color: "var(--chart-3)" },
  savings: { icon: Landmark, color: "var(--chart-4)" },
  wallet: { icon: Smartphone, color: "var(--chart-2)" },
}

/** Distinct colours for the category breakdown (ordered by size). */
export const BREAKDOWN_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-4)", "var(--chart-3)", "var(--chart-5)", "var(--muted-foreground)"]
