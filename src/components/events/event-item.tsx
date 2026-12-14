"use client"

import { addMinutes } from "date-fns"
import { motion } from "framer-motion"
import { MapPin, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n/use-i18n"
import { deleteEvent } from "@/lib/app-store"
import { EVENT_CATEGORY_STYLE } from "@/lib/categories"
import { formatTime } from "@/lib/format"
import { eventStart } from "@/lib/selectors"
import { cn } from "@/lib/utils"
import type { CalendarEvent } from "@/types"

export function EventItem({ event, now, deletable }: { event: CalendarEvent; now: Date; deletable?: boolean }) {
  const { t, locale } = useI18n()
  const start = eventStart(event)
  const end = addMinutes(start, event.durationMin)
  const live = start <= now && end >= now
  const style = EVENT_CATEGORY_STYLE[event.category]

  function remove() {
    const undo = deleteEvent(event.id)
    toast(t("calendar.deleted"), { description: event.title, action: { label: t("tasks.undo"), onClick: undo } })
  }

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      className="group flex items-stretch gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted/40"
    >
      <div className="w-12 shrink-0 pt-0.5 text-right">
        <p className="text-sm font-medium tabular-nums">{formatTime(start, locale)}</p>
        <p className="text-[11px] text-muted-foreground tabular-nums">{t("calendar.minutes", { count: event.durationMin })}</p>
      </div>
      <span className={cn("w-1 shrink-0 rounded-full", style.bar)} aria-hidden />
      <div className="min-w-0 flex-1 py-0.5">
        <p className="flex items-center gap-2 truncate text-sm font-medium">
          <span className="truncate">{event.title}</span>
          {live && (
            <span className="relative flex size-2 shrink-0" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
          )}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium", style.chip)}>
            <style.icon className="size-3" aria-hidden />
            {t(`calendar.category.${event.category}`)}
          </span>
          {event.location && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{event.location}</span>
            </span>
          )}
        </div>
      </div>
      {deletable && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={remove}
          aria-label={`${t("calendar.delete")}: ${event.title}`}
          className="self-center opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
        >
          <Trash2 aria-hidden />
        </Button>
      )}
    </motion.li>
  )
}
