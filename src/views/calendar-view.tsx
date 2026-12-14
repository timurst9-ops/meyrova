"use client"

import { addDays, startOfDay } from "date-fns"
import { AnimatePresence } from "framer-motion"
import { CalendarPlus, CalendarX2 } from "lucide-react"
import { useState } from "react"
import { EmptyState } from "@/components/common/empty-state"
import { PageHeader } from "@/components/common/page-header"
import { WidgetSkeleton } from "@/components/common/widget-skeleton"
import { EventItem } from "@/components/events/event-item"
import { useDialogs } from "@/components/providers/dialogs-provider"
import { Button } from "@/components/ui/button"
import { useAppData } from "@/hooks/use-app-data"
import { useNow } from "@/hooks/use-now"
import { useI18n } from "@/i18n/use-i18n"
import { fromDateKey, toDateKey } from "@/lib/dates"
import { capitalize, formatDate, formatRelativeDay } from "@/lib/format"
import { eventStart, getUpcomingEvents, groupEventsByDay } from "@/lib/selectors"
import { cn } from "@/lib/utils"

export function CalendarView() {
  const { t, locale } = useI18n()
  const { openDialog } = useDialogs()
  const data = useAppData()
  const now = useNow()
  const [selected, setSelected] = useState<string | null>(null)

  const addButton = (
    <Button size="lg" onClick={() => openDialog({ type: "event" })}>
      <CalendarPlus aria-hidden />
      {t("calendar.addEvent")}
    </Button>
  )

  if (!data || !now) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <PageHeader title={t("calendar.title")} description={t("calendar.subtitle")} actions={addButton} />
        <WidgetSkeleton rows={6} />
      </div>
    )
  }

  const upcoming = getUpcomingEvents(data.events, now)
  const days = Array.from({ length: 14 }, (_, i) => addDays(startOfDay(now), i))
  const countByDay = new Map<string, number>()
  for (const e of upcoming) {
    const key = toDateKey(eventStart(e))
    countByDay.set(key, (countByDay.get(key) ?? 0) + 1)
  }
  const visible = selected ? upcoming.filter((e) => toDateKey(eventStart(e)) === selected) : upcoming
  const groups = groupEventsByDay(visible)

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <PageHeader title={t("calendar.title")} description={t("calendar.subtitle")} actions={addButton} />

      <div className="scrollbar-thin -mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <div className="flex gap-2" role="listbox" aria-label={t("calendar.title")}>
          {days.map((day) => {
            const key = toDateKey(day)
            const active = selected === key
            const count = countByDay.get(key) ?? 0
            const isToday = key === toDateKey(now)
            return (
              <button
                key={key}
                type="button"
                role="option"
                aria-selected={active}
                aria-label={`${formatDate(day, "EEEE, d MMMM", locale)} — ${t("calendar.eventsOnDay", { count })}`}
                onClick={() => setSelected(active ? null : key)}
                className={cn(
                  "flex w-14 shrink-0 flex-col items-center gap-1 rounded-xl border py-2.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted/60",
                )}
              >
                <span className={cn("text-[11px] uppercase", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                  {formatDate(day, "EEEEEE", locale)}
                </span>
                <span className={cn("text-base font-semibold tabular-nums", isToday && !active && "text-primary")}>
                  {day.getDate()}
                </span>
                <span className="flex h-1.5 gap-0.5" aria-hidden>
                  {Array.from({ length: Math.min(count, 3) }, (_, i) => (
                    <span key={i} className={cn("size-1.5 rounded-full", active ? "bg-primary-foreground" : "bg-primary")} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-3 shadow-card sm:p-5">
        {groups.length === 0 ? (
          <EmptyState
            size="md"
            icon={CalendarX2}
            title={t("calendar.empty")}
            description={t("calendar.emptyHint")}
            action={
              <Button onClick={() => openDialog({ type: "event" })}>
                <CalendarPlus aria-hidden />
                {t("calendar.addEvent")}
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-5">
            {groups.map(([day, events]) => (
              <section key={day} aria-label={formatDate(fromDateKey(day), "EEEE, d MMMM", locale)}>
                <h2 className="mb-2 flex items-baseline gap-2 px-2 text-sm font-medium">
                  {formatRelativeDay(fromDateKey(day), locale, { today: t("calendar.today"), tomorrow: t("calendar.tomorrow") })}
                  <span className="text-xs font-normal text-muted-foreground">
                    {capitalize(formatDate(fromDateKey(day), "EEEE, d MMMM", locale))}
                  </span>
                </h2>
                <ul className="flex flex-col">
                  <AnimatePresence initial={false}>
                    {events.map((event) => (
                      <EventItem key={event.id} event={event} now={now} deletable />
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
