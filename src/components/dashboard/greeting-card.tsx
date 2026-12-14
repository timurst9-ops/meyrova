"use client"

import { motion } from "framer-motion"
import { CalendarDays } from "lucide-react"
import { useI18n } from "@/i18n/use-i18n"
import { toDateKey } from "@/lib/dates"
import { capitalize, formatDate } from "@/lib/format"
import type { TranslationKey } from "@/i18n"

function greetingKey(hour: number): TranslationKey {
  if (hour < 5) return "greeting.night"
  if (hour < 12) return "greeting.morning"
  if (hour < 18) return "greeting.afternoon"
  return "greeting.evening"
}

interface GreetingCardProps {
  name: string
  now: Date
  openTasks: number
  todayEvents: number
}

export function GreetingCard({ name, now, openTasks, todayEvents }: GreetingCardProps) {
  const { t, locale } = useI18n()
  const date = capitalize(formatDate(now, locale === "en" ? "EEEE, MMMM d" : "EEEE, d MMMM", locale))

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="bg-glow relative flex flex-col justify-between gap-6 overflow-hidden rounded-2xl border bg-card p-6 shadow-card sm:p-7"
    >
      <div
        className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-primary/10 blur-3xl"
        aria-hidden
      />
      <div className="relative">
        <p className="inline-flex items-center gap-1.5 rounded-full border bg-background/60 px-2.5 py-1 text-xs text-muted-foreground backdrop-blur">
          <CalendarDays className="size-3.5" aria-hidden />
          <time dateTime={toDateKey(now)}>{date}</time>
        </p>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          {t(greetingKey(now.getHours()))}, {name}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {openTasks === 0 && todayEvents === 0
            ? t("greeting.allClear")
            : t("greeting.summary", { tasks: openTasks, events: todayEvents })}
        </p>
      </div>
    </motion.section>
  )
}
