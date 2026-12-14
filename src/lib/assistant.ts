import type { TFunction } from "@/i18n"
import type { AppData, Locale } from "@/types"
import { formatMoney, formatRelativeDay, formatTime } from "./format"
import { getMonthSummary, getTodayEvents, getTodayTasks, getUpcomingEvents, eventStart } from "./selectors"

type Intent = "today" | "spending" | "events" | "plan" | "fallback"

const KEYWORDS: Record<Exclude<Intent, "fallback">, string[]> = {
  plan: ["план", "спланир", "plan", "reja", "rejalashtir"],
  spending: ["трат", "расход", "деньг", "бюджет", "spend", "money", "budget", "expense", "sarf", "xarajat", "pul", "byudjet"],
  events: ["встреч", "событ", "календар", "meeting", "event", "calendar", "uchrashuv", "tadbir", "kalendar"],
  today: ["сегодня", "задач", "today", "task", "bugun", "vazifa"],
}

export function detectIntent(text: string): Intent {
  const q = text.toLowerCase()
  for (const intent of ["plan", "spending", "events", "today"] as const) {
    if (KEYWORDS[intent].some((k) => q.includes(k))) return intent
  }
  return "fallback"
}

/**
 * Local, rule-based demo replies built from the user's own data.
 * No external AI is called in Phase 1.
 */
export function generateReply(text: string, data: AppData, now: Date, locale: Locale, t: TFunction): string {
  const intent = detectIntent(text)
  const quote = (s: string) => (locale === "en" ? `“${s}”` : `«${s}»`)

  switch (intent) {
    case "today": {
      const tasks = getTodayTasks(data.tasks, now)
      if (tasks.length === 0) return t("assistant.replies.todayNone")
      const open = tasks.filter((task) => !task.completed)
      if (open.length === 0) return t("assistant.replies.todayDone")
      return t("assistant.replies.today", {
        total: tasks.length,
        done: tasks.length - open.length,
        list: open.map((task) => quote(task.title)).join(", "),
      })
    }
    case "spending": {
      const summary = getMonthSummary(data.transactions, now, data.profile.monthlyBudget)
      if (summary.expenses === 0) return t("assistant.replies.spendingNone")
      const top = summary.byCategory[0]
      return t("assistant.replies.spending", {
        expenses: formatMoney(summary.expenses, locale),
        income: formatMoney(summary.income, locale),
        category: t(`finance.category.${top.category}`),
        categoryAmount: formatMoney(top.amount, locale),
      })
    }
    case "events": {
      const events = getUpcomingEvents(data.events, now, 3)
      if (events.length === 0) return t("assistant.replies.eventsNone")
      const labels = { today: t("calendar.today"), tomorrow: t("calendar.tomorrow") }
      return t("assistant.replies.events", {
        list: events
          .map((e) => {
            const start = eventStart(e)
            return `${quote(e.title)} — ${formatRelativeDay(start, locale, labels).toLowerCase()}, ${formatTime(start, locale)}`
          })
          .join("; "),
      })
    }
    case "plan": {
      const open = getTodayTasks(data.tasks, now).filter((task) => !task.completed)
      if (open.length === 0) return t("assistant.replies.planNone")
      const first = [...open].sort((a, b) => (a.priority === "high" ? -1 : b.priority === "high" ? 1 : 0))[0]
      const nextEvent = getTodayEvents(data.events, now)[0]
      return t("assistant.replies.plan", {
        task: first.title,
        event: nextEvent
          ? `${quote(nextEvent.title)} — ${formatTime(eventStart(nextEvent), locale)}`
          : t("assistant.replies.planNoEvent"),
      })
    }
    default:
      return t("assistant.replies.fallback")
  }
}
