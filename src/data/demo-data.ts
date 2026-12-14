import { addDays, setDate, startOfDay, startOfMonth, subDays, subMonths } from "date-fns"
import { toDateKey } from "@/lib/dates"
import type {
  AppData,
  AppNotification,
  CalendarEvent,
  EventCategory,
  Locale,
  Task,
  TaskCategory,
  TaskPriority,
  Transaction,
  TransactionCategory,
  TransactionType,
} from "@/types"

export const DATA_VERSION = 1

/** Localised demo strings: [ru, en, uz] */
type L = readonly [string, string, string]
const pick = (text: L, locale: Locale) => text[locale === "ru" ? 0 : locale === "en" ? 1 : 2]

const at = (base: Date, hours: number, minutes = 0) => {
  const d = new Date(base)
  d.setHours(hours, minutes, 0, 0)
  return d
}

/* ------------------------------------------------------------------ */
/* Tasks                                                              */
/* ------------------------------------------------------------------ */

interface TaskSeed {
  title: L
  category: TaskCategory
  priority: TaskPriority
  dayOffset: number
  time?: string
  progress: number
  completedHoursAgo?: number
}

const TASKS: TaskSeed[] = [
  { title: ["Подготовить квартальный отчёт", "Prepare the quarterly report", "Choraklik hisobotni tayyorlash"], category: "work", priority: "high", dayOffset: 0, time: "10:00", progress: 60 },
  { title: ["Утренняя пробежка 5 км", "Morning run, 5 km", "Ertalabki yugurish, 5 km"], category: "health", priority: "medium", dayOffset: 0, time: "07:30", progress: 100, completedHoursAgo: 0 },
  { title: ["Оплатить коммунальные услуги", "Pay utility bills", "Kommunal to‘lovlarni to‘lash"], category: "home", priority: "medium", dayOffset: 0, time: "18:00", progress: 0 },
  { title: ["Урок английского: подготовка к IELTS", "English lesson: IELTS prep", "Ingliz tili darsi: IELTS tayyorgarlik"], category: "learning", priority: "low", dayOffset: 0, time: "19:30", progress: 30 },
  { title: ["Позвонить родителям", "Call my parents", "Ota-onamga qo‘ng‘iroq qilish"], category: "personal", priority: "medium", dayOffset: 0, time: "20:30", progress: 0 },
  { title: ["Обновить резюме и портфолио", "Update resume and portfolio", "Rezyume va portfolioni yangilash"], category: "work", priority: "low", dayOffset: -1, progress: 40 },
  { title: ["Код-ревью мобильного приложения", "Code review for the mobile app", "Mobil ilova kodini ko‘rib chiqish"], category: "work", priority: "high", dayOffset: 1, time: "11:00", progress: 0 },
  { title: ["Купить подарок сестре на день рождения", "Buy a birthday gift for my sister", "Singlimga tug‘ilgan kun sovg‘asi olish"], category: "personal", priority: "medium", dayOffset: 2, progress: 0 },
  { title: ["Записаться на техосмотр автомобиля", "Book a car service appointment", "Avtomobil texko‘rigiga yozilish"], category: "home", priority: "low", dayOffset: 3, progress: 0 },
  { title: ["Спланировать поездку в Самарканд", "Plan a weekend trip to Samarkand", "Samarqandga sayohatni rejalashtirish"], category: "personal", priority: "low", dayOffset: 5, progress: 20 },
]

/** Completed tasks over the last 6 days — feeds productivity stats. */
const HISTORY: { title: L; category: TaskCategory; daysAgo: number }[] = [
  { title: ["Ответить на письма", "Reply to emails", "Xatlarga javob berish"], category: "work", daysAgo: 1 },
  { title: ["Тренировка в зале", "Gym workout", "Sport zalida mashg‘ulot"], category: "health", daysAgo: 1 },
  { title: ["Прочитать 30 страниц", "Read 30 pages", "30 bet kitob o‘qish"], category: "learning", daysAgo: 2 },
  { title: ["Подготовить презентацию", "Prepare a presentation", "Taqdimot tayyorlash"], category: "work", daysAgo: 2 },
  { title: ["Закупить продукты", "Grocery shopping", "Oziq-ovqat xarid qilish"], category: "home", daysAgo: 2 },
  { title: ["Медитация 10 минут", "10-minute meditation", "10 daqiqa meditatsiya"], category: "health", daysAgo: 3 },
  { title: ["Исправить баг в оплате", "Fix the checkout bug", "To‘lovdagi xatoni tuzatish"], category: "work", daysAgo: 4 },
  { title: ["Оплатить интернет", "Pay the internet bill", "Internet uchun to‘lash"], category: "home", daysAgo: 4 },
  { title: ["Модуль онлайн-курса", "Online course module", "Onlayn kurs moduli"], category: "learning", daysAgo: 4 },
  { title: ["Уборка в квартире", "Clean the apartment", "Uyni tozalash"], category: "home", daysAgo: 5 },
  { title: ["Недельный обзор целей", "Weekly goals review", "Haftalik maqsadlar sharhi"], category: "personal", daysAgo: 6 },
  { title: ["Созвон с командой дизайна", "Design team call", "Dizayn jamoasi bilan qo‘ng‘iroq"], category: "work", daysAgo: 6 },
]

function buildTasks(locale: Locale, now: Date): Task[] {
  const today = startOfDay(now)
  const active = TASKS.map<Task>((seed, i) => {
    const completed = seed.progress === 100
    return {
      id: `task_demo_${i}`,
      title: pick(seed.title, locale),
      category: seed.category,
      priority: seed.priority,
      dueDate: toDateKey(addDays(today, seed.dayOffset)),
      time: seed.time,
      progress: seed.progress,
      completed,
      createdAt: subDays(today, 3).toISOString(),
      completedAt: completed ? new Date(Math.min(now.getTime(), at(today, 8, 10).getTime())).toISOString() : undefined,
    }
  })
  const history = HISTORY.map<Task>((seed, i) => {
    const day = subDays(today, seed.daysAgo)
    return {
      id: `task_hist_${i}`,
      title: pick(seed.title, locale),
      category: seed.category,
      priority: "medium",
      dueDate: toDateKey(day),
      progress: 100,
      completed: true,
      createdAt: subDays(day, 1).toISOString(),
      completedAt: at(day, 11 + (i % 7)).toISOString(),
    }
  })
  return [...active, ...history]
}

/* ------------------------------------------------------------------ */
/* Events                                                             */
/* ------------------------------------------------------------------ */

const EVENTS: { title: L; location?: L; category: EventCategory; dayOffset: number; h: number; m: number; duration: number }[] = [
  { title: ["Синк команды: роадмап продукта", "Team sync: product roadmap", "Jamoa uchrashuvi: mahsulot rejasi"], location: ["Zoom", "Zoom", "Zoom"], category: "meeting", dayOffset: 0, h: 15, m: 0, duration: 45 },
  { title: ["Ужин с друзьями", "Dinner with friends", "Do‘stlar bilan kechki ovqat"], location: ["Ресторан, Ташкент Сити", "Restaurant, Tashkent City", "Restoran, Tashkent City"], category: "personal", dayOffset: 0, h: 21, m: 0, duration: 120 },
  { title: ["Приём у стоматолога", "Dentist appointment", "Stomatolog qabuli"], location: ["Клиника, Юнусабад", "Clinic, Yunusabad", "Klinika, Yunusobod"], category: "health", dayOffset: 1, h: 9, m: 30, duration: 60 },
  { title: ["Встреча с инвесторами", "Investor meeting", "Investorlar bilan uchrashuv"], location: ["Офис, Мирзо-Улугбек", "Office, Mirzo Ulugbek", "Ofis, Mirzo Ulug‘bek"], category: "meeting", dayOffset: 1, h: 14, m: 0, duration: 90 },
  { title: ["Семейный ужин", "Family dinner", "Oilaviy kechki ovqat"], location: ["Дома", "At home", "Uyda"], category: "family", dayOffset: 2, h: 19, m: 0, duration: 120 },
  { title: ["Йога", "Yoga class", "Yoga mashg‘uloti"], location: ["Студия, Чиланзар", "Studio, Chilanzar", "Studiya, Chilonzor"], category: "health", dayOffset: 4, h: 8, m: 0, duration: 60 },
  { title: ["Плов с друзьями", "Plov with friends", "Do‘stlar bilan osh"], location: ["Центр плова", "Plov center", "Osh markazi"], category: "personal", dayOffset: 6, h: 12, m: 0, duration: 90 },
]

function buildEvents(locale: Locale, now: Date): CalendarEvent[] {
  const today = startOfDay(now)
  return EVENTS.map((seed, i) => ({
    id: `event_demo_${i}`,
    title: pick(seed.title, locale),
    location: seed.location ? pick(seed.location, locale) : undefined,
    category: seed.category,
    start: at(addDays(today, seed.dayOffset), seed.h, seed.m).toISOString(),
    durationMin: seed.duration,
  }))
}

/* ------------------------------------------------------------------ */
/* Transactions (UZS)                                                 */
/* ------------------------------------------------------------------ */

interface TxSeed {
  title: L
  amount: number
  type: TransactionType
  category: TransactionCategory
  daysAgo: number
  h: number
}

const CURRENT_MONTH: TxSeed[] = [
  { title: ["Продукты — Korzinka", "Groceries — Korzinka", "Oziq-ovqat — Korzinka"], amount: 486_000, type: "expense", category: "food", daysAgo: 0, h: 9 },
  { title: ["Такси — Yandex Go", "Taxi — Yandex Go", "Taksi — Yandex Go"], amount: 42_000, type: "expense", category: "transport", daysAgo: 0, h: 8 },
  { title: ["Кофе и завтрак", "Coffee and breakfast", "Qahva va nonushta"], amount: 68_000, type: "expense", category: "food", daysAgo: 1, h: 9 },
  { title: ["Коммунальные платежи", "Utility bills", "Kommunal to‘lovlar"], amount: 640_000, type: "expense", category: "utilities", daysAgo: 2, h: 18 },
  { title: ["Заказ на Uzum Market", "Uzum Market order", "Uzum Market buyurtmasi"], amount: 1_250_000, type: "expense", category: "shopping", daysAgo: 3, h: 21 },
  { title: ["Аптека", "Pharmacy", "Dorixona"], amount: 156_000, type: "expense", category: "health", daysAgo: 4, h: 17 },
  { title: ["Фриланс-проект: лендинг", "Freelance project: landing page", "Frilans loyiha: landing sahifa"], amount: 4_200_000, type: "income", category: "freelance", daysAgo: 5, h: 15 },
  { title: ["Кино", "Cinema", "Kino"], amount: 120_000, type: "expense", category: "entertainment", daysAgo: 6, h: 20 },
  { title: ["Ресторан", "Restaurant", "Restoran"], amount: 380_000, type: "expense", category: "food", daysAgo: 7, h: 20 },
  { title: ["Заправка", "Fuel", "Yoqilg‘i"], amount: 280_000, type: "expense", category: "transport", daysAgo: 8, h: 8 },
  { title: ["Абонемент в спортзал", "Gym membership", "Sport zali abonementi"], amount: 450_000, type: "expense", category: "health", daysAgo: 9, h: 19 },
  { title: ["Курсы английского", "English courses", "Ingliz tili kurslari"], amount: 900_000, type: "expense", category: "education", daysAgo: 10, h: 12 },
  { title: ["Продукты — Makro", "Groceries — Makro", "Oziq-ovqat — Makro"], amount: 520_000, type: "expense", category: "food", daysAgo: 11, h: 19 },
  { title: ["Мобильная связь", "Mobile plan", "Mobil aloqa"], amount: 99_000, type: "expense", category: "utilities", daysAgo: 12, h: 10 },
]

const PREVIOUS_MONTH: { title: L; amount: number; type: TransactionType; category: TransactionCategory; day: number }[] = [
  { title: ["Зарплата", "Salary", "Maosh"], amount: 18_500_000, type: "income", category: "salary", day: 1 },
  { title: ["Фриланс-проект", "Freelance project", "Frilans loyiha"], amount: 2_800_000, type: "income", category: "freelance", day: 18 },
  { title: ["Продукты", "Groceries", "Oziq-ovqat"], amount: 2_150_000, type: "expense", category: "food", day: 6 },
  { title: ["Коммунальные платежи", "Utility bills", "Kommunal to‘lovlar"], amount: 610_000, type: "expense", category: "utilities", day: 10 },
  { title: ["Покупки одежды", "Clothes shopping", "Kiyim xaridi"], amount: 1_900_000, type: "expense", category: "shopping", day: 14 },
  { title: ["Транспорт", "Transport", "Transport"], amount: 540_000, type: "expense", category: "transport", day: 20 },
  { title: ["Развлечения", "Entertainment", "Ko‘ngilochar"], amount: 720_000, type: "expense", category: "entertainment", day: 24 },
  { title: ["Курсы английского", "English courses", "Ingliz tili kurslari"], amount: 900_000, type: "expense", category: "education", day: 11 },
  { title: ["Здоровье", "Health", "Salomatlik"], amount: 480_000, type: "expense", category: "health", day: 27 },
]

function buildTransactions(locale: Locale, now: Date): Transaction[] {
  const monthStart = startOfMonth(now)
  const maxDaysAgo = now.getDate() - 1
  const current = CURRENT_MONTH.map<Transaction>((seed, i) => {
    const day = subDays(startOfDay(now), Math.min(seed.daysAgo, maxDaysAgo))
    const date = at(day, seed.h)
    return {
      id: `tx_demo_${i}`,
      title: pick(seed.title, locale),
      amount: seed.amount,
      type: seed.type,
      category: seed.category,
      date: new Date(Math.min(date.getTime(), now.getTime())).toISOString(),
    }
  })
  const salary: Transaction = {
    id: "tx_demo_salary",
    title: pick(["Зарплата", "Salary", "Maosh"], locale),
    amount: 18_500_000,
    type: "income",
    category: "salary",
    date: at(monthStart, 10).getTime() > now.getTime() ? now.toISOString() : at(monthStart, 10).toISOString(),
  }
  const prevMonth = subMonths(monthStart, 1)
  const previous = PREVIOUS_MONTH.map<Transaction>((seed, i) => ({
    id: `tx_prev_${i}`,
    title: pick(seed.title, locale),
    amount: seed.amount,
    type: seed.type,
    category: seed.category,
    date: at(setDate(prevMonth, Math.min(seed.day, 28)), 12).toISOString(),
  }))
  return [...current, salary, ...previous].sort((a, b) => b.date.localeCompare(a.date))
}

/* ------------------------------------------------------------------ */
/* Notifications & focus                                              */
/* ------------------------------------------------------------------ */

function buildNotifications(locale: Locale, now: Date): AppNotification[] {
  const items: { kind: AppNotification["kind"]; title: L; body: L; href: string; minutesAgo: number; read: boolean }[] = [
    {
      kind: "event",
      title: ["Скоро встреча", "Meeting coming up", "Uchrashuv yaqinlashmoqda"],
      body: ["Синк команды: роадмап продукта — сегодня в 15:00", "Team sync: product roadmap — today at 3:00 PM", "Jamoa uchrashuvi — bugun 15:00 da"],
      href: "/calendar",
      minutesAgo: 12,
      read: false,
    },
    {
      kind: "task",
      title: ["Просроченная задача", "Overdue task", "Muddati o‘tgan vazifa"],
      body: ["«Обновить резюме и портфолио» — срок был вчера", "“Update resume and portfolio” was due yesterday", "«Rezyume va portfolioni yangilash» muddati kecha edi"],
      href: "/tasks",
      minutesAgo: 95,
      read: false,
    },
    {
      kind: "finance",
      title: ["Бюджет месяца", "Monthly budget", "Oylik byudjet"],
      body: ["Расходы на покупки выше обычного на 18%", "Shopping spend is 18% above usual", "Xaridlarga xarajat odatdagidan 18% yuqori"],
      href: "/finance",
      minutesAgo: 60 * 5,
      read: false,
    },
    {
      kind: "system",
      title: ["Добро пожаловать в MEYROVA", "Welcome to MEYROVA", "MEYROVA ga xush kelibsiz"],
      body: ["Это демо-версия: все данные хранятся только в вашем браузере", "This is a demo: all data stays in your browser", "Bu demo: barcha ma’lumotlar faqat brauzeringizda saqlanadi"],
      href: "/settings",
      minutesAgo: 60 * 26,
      read: true,
    },
  ]
  return items.map((n, i) => ({
    id: `notif_demo_${i}`,
    kind: n.kind,
    title: pick(n.title, locale),
    body: pick(n.body, locale),
    href: n.href,
    createdAt: new Date(now.getTime() - n.minutesAgo * 60_000).toISOString(),
    read: n.read,
  }))
}

function buildFocus(now: Date): Record<string, number> {
  const minutes = [85, 120, 75, 180, 60, 140, 95] // today … 6 days ago
  return Object.fromEntries(minutes.map((m, i) => [toDateKey(subDays(now, i)), m]))
}

export function createDemoData(locale: Locale, now: Date = new Date()): AppData {
  return {
    version: DATA_VERSION,
    profile: {
      name: pick(["Тимур", "Timur", "Timur"], locale),
      email: "demo@meyrova.app",
      monthlyBudget: 12_000_000,
    },
    tasks: buildTasks(locale, now),
    transactions: buildTransactions(locale, now),
    events: buildEvents(locale, now),
    notifications: buildNotifications(locale, now),
    chat: [],
    focus: buildFocus(now),
  }
}
