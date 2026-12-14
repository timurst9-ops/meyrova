import { setDate, startOfDay, startOfMonth, subDays, subMonths } from "date-fns"
import { accountBalances } from "@/lib/finance"
import type {
  Account,
  AccountType,
  CategoryBudget,
  CurrencyCode,
  Locale,
  Transaction,
  TransactionCategory,
  TransactionType,
} from "@/types"

/*
 * Fictional finance demo data. All institutions are invented ("Demo" in the
 * name) and nothing here represents a real bank, card or person.
 */

type L = readonly [string, string, string]
const pick = (text: L, locale: Locale) => text[locale === "ru" ? 0 : locale === "en" ? 1 : 2]

const at = (base: Date, hours: number, minutes = 0) => {
  const d = new Date(base)
  d.setHours(hours, minutes, 0, 0)
  return d
}

/** Deterministic 0…1 variation so the demo looks organic but is stable. */
const vary = (m: number, seed: number) => ((m * 7919 + seed * 104729) % 1000) / 1000
const round = (n: number, step = 1000) => Math.round(n / step) * step

export const DEMO_ACCOUNT = {
  card: "acc_demo_card",
  cash: "acc_demo_cash",
  savings: "acc_demo_savings",
  wallet: "acc_demo_wallet",
  usd: "acc_demo_usd",
} as const

interface AccountSeed {
  id: string
  name: L
  institution?: string
  type: AccountType
  currency: CurrencyCode
  /** Balance we want the account to show today */
  target: number
}

const ACCOUNTS: AccountSeed[] = [
  { id: DEMO_ACCOUNT.card, name: ["Основная карта", "Main card", "Asosiy karta"], institution: "Lumen Demo Bank", type: "card", currency: "UZS", target: 8_450_000 },
  { id: DEMO_ACCOUNT.cash, name: ["Наличные", "Cash", "Naqd pul"], type: "cash", currency: "UZS", target: 620_000 },
  { id: DEMO_ACCOUNT.savings, name: ["Накопления", "Savings", "Jamg‘arma"], institution: "Orion Demo Savings", type: "savings", currency: "UZS", target: 74_500_000 },
  { id: DEMO_ACCOUNT.wallet, name: ["Электронный кошелёк", "E-wallet", "Elektron hamyon"], institution: "Zephyr Demo Pay", type: "wallet", currency: "UZS", target: 1_350_000 },
  { id: DEMO_ACCOUNT.usd, name: ["Валютный счёт", "USD account", "Valyuta hisobi"], institution: "Lumen Demo Bank", type: "savings", currency: "USD", target: 1_250 },
]

/* ------------------------------------------------------------------ */
/* Current month — detailed                                           */
/* ------------------------------------------------------------------ */

interface TxSeed {
  title: L
  amount: number
  type: TransactionType
  category: TransactionCategory
  daysAgo: number
  h: number
  account: string
  to?: string
}

const CURRENT_MONTH: TxSeed[] = [
  { title: ["Продукты в супермаркете", "Supermarket groceries", "Supermarketda oziq-ovqat"], amount: 486_000, type: "expense", category: "food", daysAgo: 0, h: 9, account: DEMO_ACCOUNT.card },
  { title: ["Такси", "Taxi", "Taksi"], amount: 42_000, type: "expense", category: "transport", daysAgo: 0, h: 8, account: DEMO_ACCOUNT.wallet },
  { title: ["Кофе и завтрак", "Coffee and breakfast", "Qahva va nonushta"], amount: 68_000, type: "expense", category: "food", daysAgo: 1, h: 9, account: DEMO_ACCOUNT.cash },
  { title: ["Коммунальные платежи", "Utility bills", "Kommunal to‘lovlar"], amount: 640_000, type: "expense", category: "utilities", daysAgo: 2, h: 18, account: DEMO_ACCOUNT.card },
  { title: ["Заказ в интернет-магазине", "Online store order", "Internet-do‘kon buyurtmasi"], amount: 1_250_000, type: "expense", category: "shopping", daysAgo: 3, h: 21, account: DEMO_ACCOUNT.wallet },
  { title: ["Аптека", "Pharmacy", "Dorixona"], amount: 156_000, type: "expense", category: "health", daysAgo: 4, h: 17, account: DEMO_ACCOUNT.cash },
  { title: ["Фриланс-проект: лендинг", "Freelance project: landing page", "Frilans loyiha: landing sahifa"], amount: 4_200_000, type: "income", category: "freelance", daysAgo: 5, h: 15, account: DEMO_ACCOUNT.wallet },
  { title: ["Кино", "Cinema", "Kino"], amount: 120_000, type: "expense", category: "entertainment", daysAgo: 6, h: 20, account: DEMO_ACCOUNT.card },
  { title: ["Ресторан", "Restaurant", "Restoran"], amount: 380_000, type: "expense", category: "food", daysAgo: 7, h: 20, account: DEMO_ACCOUNT.card },
  { title: ["Заправка", "Fuel", "Yoqilg‘i"], amount: 280_000, type: "expense", category: "transport", daysAgo: 8, h: 8, account: DEMO_ACCOUNT.card },
  { title: ["Абонемент в спортзал", "Gym membership", "Sport zali abonementi"], amount: 450_000, type: "expense", category: "health", daysAgo: 9, h: 19, account: DEMO_ACCOUNT.card },
  { title: ["Курсы английского", "English courses", "Ingliz tili kurslari"], amount: 900_000, type: "expense", category: "education", daysAgo: 10, h: 12, account: DEMO_ACCOUNT.card },
  { title: ["Продукты на рынке", "Groceries at the bazaar", "Bozordan oziq-ovqat"], amount: 520_000, type: "expense", category: "food", daysAgo: 11, h: 11, account: DEMO_ACCOUNT.cash },
  { title: ["Мобильная связь", "Mobile plan", "Mobil aloqa"], amount: 99_000, type: "expense", category: "utilities", daysAgo: 12, h: 10, account: DEMO_ACCOUNT.wallet },
  { title: ["Подписка на сервисы", "App subscriptions", "Xizmatlarga obuna"], amount: 15, type: "expense", category: "entertainment", daysAgo: 6, h: 12, account: DEMO_ACCOUNT.usd },
]

/* Entries pinned to a day of the month (salary, rent, transfers). */
const MONTHLY_FIXED = (salary: number): (Omit<TxSeed, "daysAgo"> & { day: number })[] => [
  { title: ["Зарплата", "Salary", "Maosh"], amount: salary, type: "income", category: "salary", day: 1, h: 10, account: DEMO_ACCOUNT.card },
  { title: ["Аренда квартиры", "Apartment rent", "Kvartira ijarasi"], amount: 5_500_000, type: "expense", category: "other_expense", day: 2, h: 12, account: DEMO_ACCOUNT.card },
  { title: ["Перевод на накопления", "Transfer to savings", "Jamg‘armaga o‘tkazma"], amount: 5_000_000, type: "transfer", category: "transfer", day: 2, h: 13, account: DEMO_ACCOUNT.card, to: DEMO_ACCOUNT.savings },
  { title: ["Помощь родителям", "Support for parents", "Ota-onaga yordam"], amount: 2_000_000, type: "expense", category: "other_expense", day: 2, h: 19, account: DEMO_ACCOUNT.card },
  { title: ["Снятие наличных", "Cash withdrawal", "Naqd pul yechish"], amount: 500_000, type: "transfer", category: "transfer", day: 3, h: 18, account: DEMO_ACCOUNT.card, to: DEMO_ACCOUNT.cash },
]

/* ------------------------------------------------------------------ */
/* Previous 11 months — generated                                     */
/* ------------------------------------------------------------------ */

function buildHistoryMonth(locale: Locale, monthStart: Date, m: number): Transaction[] {
  const list: Transaction[] = []
  const add = (seed: Omit<TxSeed, "daysAgo"> & { day: number }, key: string) =>
    list.push({
      id: `tx_hist_${m}_${key}`,
      title: pick(seed.title, locale),
      amount: seed.amount,
      type: seed.type,
      category: seed.category,
      date: at(setDate(monthStart, seed.day), seed.h).toISOString(),
      accountId: seed.account,
      toAccountId: seed.to,
    })

  const salary = m >= 6 ? 17_000_000 : 18_500_000
  MONTHLY_FIXED(salary).forEach((seed, i) => add(seed, `fixed${i}`))

  const winter = [11, 0, 1].includes(monthStart.getMonth())
  const variable: (Omit<TxSeed, "daysAgo" | "amount"> & { day: number; base: number; spread: number })[] = [
    { title: ["Продукты в супермаркете", "Supermarket groceries", "Supermarketda oziq-ovqat"], base: 900_000, spread: 500_000, type: "expense", category: "food", day: 6, h: 19, account: DEMO_ACCOUNT.card },
    { title: ["Продукты в супермаркете", "Supermarket groceries", "Supermarketda oziq-ovqat"], base: 800_000, spread: 400_000, type: "expense", category: "food", day: 19, h: 19, account: DEMO_ACCOUNT.card },
    { title: ["Продукты на рынке", "Groceries at the bazaar", "Bozordan oziq-ovqat"], base: 300_000, spread: 200_000, type: "expense", category: "food", day: 12, h: 11, account: DEMO_ACCOUNT.cash },
    { title: ["Коммунальные платежи", "Utility bills", "Kommunal to‘lovlar"], base: winter ? 850_000 : 520_000, spread: 150_000, type: "expense", category: "utilities", day: 10, h: 18, account: DEMO_ACCOUNT.card },
    { title: ["Транспорт", "Transport", "Transport"], base: 380_000, spread: 260_000, type: "expense", category: "transport", day: 15, h: 9, account: DEMO_ACCOUNT.card },
    { title: ["Покупки", "Shopping", "Xaridlar"], base: 500_000, spread: 1_600_000, type: "expense", category: "shopping", day: 21, h: 20, account: DEMO_ACCOUNT.wallet },
    { title: ["Развлечения", "Entertainment", "Ko‘ngilochar"], base: 250_000, spread: 550_000, type: "expense", category: "entertainment", day: 24, h: 21, account: DEMO_ACCOUNT.card },
    { title: ["Здоровье", "Health", "Salomatlik"], base: 200_000, spread: 450_000, type: "expense", category: "health", day: 17, h: 17, account: DEMO_ACCOUNT.cash },
  ]
  variable.forEach((seed, i) =>
    add({ ...seed, amount: round(seed.base + vary(m, i + 1) * seed.spread) }, `var${i}`),
  )

  if (m <= 4) {
    add({ title: ["Курсы английского", "English courses", "Ingliz tili kurslari"], amount: 900_000, type: "expense", category: "education", day: 11, h: 12, account: DEMO_ACCOUNT.card }, "edu")
  }
  if (m % 3 !== 0) {
    const freelance = round(1_500_000 + vary(m, 42) * 2_500_000, 100_000)
    add({ title: ["Фриланс-проект", "Freelance project", "Frilans loyiha"], amount: freelance, type: "income", category: "freelance", day: 18, h: 15, account: DEMO_ACCOUNT.wallet }, "free")
    add({ title: ["Перевод на накопления", "Transfer to savings", "Jamg‘armaga o‘tkazma"], amount: round(freelance * 0.5, 100_000), type: "transfer", category: "transfer", day: 26, h: 12, account: DEMO_ACCOUNT.wallet, to: DEMO_ACCOUNT.savings }, "wsave")
  }
  add({ title: ["Подписка на сервисы", "App subscriptions", "Xizmatlarga obuna"], amount: 15, type: "expense", category: "entertainment", day: 8, h: 12, account: DEMO_ACCOUNT.usd }, "usd")
  return list
}

/* ------------------------------------------------------------------ */

export function buildFinance(locale: Locale, now: Date): { accounts: Account[]; transactions: Transaction[]; budgets: CategoryBudget[] } {
  const today = startOfDay(now)
  const monthStart = startOfMonth(now)
  const clampNow = (d: Date) => new Date(Math.min(d.getTime(), now.getTime())).toISOString()

  const current: Transaction[] = CURRENT_MONTH.map((seed, i) => ({
    id: `tx_demo_${i}`,
    title: pick(seed.title, locale),
    amount: seed.amount,
    type: seed.type,
    category: seed.category,
    date: clampNow(at(subDays(today, Math.min(seed.daysAgo, now.getDate() - 1)), seed.h)),
    accountId: seed.account,
    toAccountId: seed.to,
  }))
  const fixed: Transaction[] = MONTHLY_FIXED(18_500_000).map((seed, i) => ({
    id: `tx_demo_fixed_${i}`,
    title: pick(seed.title, locale),
    amount: seed.amount,
    type: seed.type,
    category: seed.category,
    date: clampNow(at(setDate(monthStart, Math.min(seed.day, now.getDate())), seed.h)),
    accountId: seed.account,
    toAccountId: seed.to,
  }))
  const history = Array.from({ length: 11 }, (_, i) => buildHistoryMonth(locale, subMonths(monthStart, i + 1), i + 1)).flat()

  const transactions = [...current, ...fixed, ...history].sort((a, b) => b.date.localeCompare(a.date))

  // Derive opening balances so each account shows its target balance today.
  const draft: Account[] = ACCOUNTS.map((a) => ({
    id: a.id,
    name: pick(a.name, locale),
    institution: a.institution,
    type: a.type,
    currency: a.currency,
    openingBalance: 0,
    createdAt: subMonths(monthStart, 12).toISOString(),
  }))
  const flows = accountBalances(draft, transactions)
  const accounts = draft.map((a, i) => ({ ...a, openingBalance: ACCOUNTS[i].target - (flows.get(a.id) ?? 0) }))

  const budgets: CategoryBudget[] = [
    { category: "food", limit: 2_500_000 },
    { category: "shopping", limit: 1_200_000 },
    { category: "transport", limit: 800_000 },
    { category: "health", limit: 700_000 },
    { category: "entertainment", limit: 600_000 },
  ]

  return { accounts, transactions, budgets }
}
