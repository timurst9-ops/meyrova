"use client"

import { ArrowRight, CalendarDays, CalendarPlus, CalendarX2 } from "lucide-react"
import Link from "next/link"
import { EmptyState } from "@/components/common/empty-state"
import { WidgetCard } from "@/components/common/widget-card"
import { EventItem } from "@/components/events/event-item"
import { useDialogs } from "@/components/providers/dialogs-provider"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n/use-i18n"
import { fromDateKey } from "@/lib/dates"
import { formatRelativeDay } from "@/lib/format"
import { groupEventsByDay } from "@/lib/selectors"
import type { CalendarEvent } from "@/types"

export function UpcomingEventsWidget({ events, now }: { events: CalendarEvent[]; now: Date }) {
  const { t, locale } = useI18n()
  const { openDialog } = useDialogs()
  const groups = groupEventsByDay(events)

  return (
    <WidgetCard
      title={t("dashboard.upcomingEvents")}
      icon={CalendarDays}
      index={4}
      action={
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" onClick={() => openDialog({ type: "event" })} aria-label={t("calendar.addEvent")}>
            <CalendarPlus aria-hidden />
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/calendar">
              {t("dashboard.viewAll")}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      }
    >
      {groups.length === 0 ? (
        <EmptyState
          icon={CalendarX2}
          title={t("calendar.empty")}
          description={t("calendar.emptyHint")}
          action={
            <Button size="sm" onClick={() => openDialog({ type: "event" })}>
              <CalendarPlus aria-hidden />
              {t("calendar.addEvent")}
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {groups.map(([day, dayEvents]) => (
            <div key={day}>
              <p className="mb-1 text-xs font-medium text-muted-foreground">
                {formatRelativeDay(fromDateKey(day), locale, { today: t("calendar.today"), tomorrow: t("calendar.tomorrow") })}
              </p>
              <ul className="-mx-2 flex flex-col">
                {dayEvents.map((event) => (
                  <EventItem key={event.id} event={event} now={now} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </WidgetCard>
  )
}
