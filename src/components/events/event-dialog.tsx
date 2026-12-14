"use client"

import { useState, type FormEvent } from "react"
import { toast } from "sonner"
import { FormField, controlClass } from "@/components/common/form-field"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useNow } from "@/hooks/use-now"
import { useI18n } from "@/i18n/use-i18n"
import { addEvent } from "@/lib/app-store"
import { EVENT_CATEGORIES, EVENT_CATEGORY_STYLE } from "@/lib/categories"
import { combineDateTime, toDateKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import type { EventCategory } from "@/types"

const DURATIONS = [15, 30, 45, 60, 90, 120]

interface EventDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EventDialog({ open, onOpenChange }: EventDialogProps) {
  const { t } = useI18n()
  const now = useNow()
  const [title, setTitle] = useState("")
  const [date, setDate] = useState<string | null>(null)
  const [time, setTime] = useState("10:00")
  const [duration, setDuration] = useState(60)
  const [location, setLocation] = useState("")
  const [category, setCategory] = useState<EventCategory>("meeting")
  const [error, setError] = useState<string>()

  const dateValue = date ?? (now ? toDateKey(now) : "")

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) {
      setError(t("calendar.titleRequired"))
      return
    }
    addEvent({
      title: title.trim(),
      start: combineDateTime(dateValue || toDateKey(new Date()), time || "10:00").toISOString(),
      durationMin: duration,
      location: location.trim() || undefined,
      category,
    })
    toast.success(t("calendar.created"), { description: title.trim() })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-5" noValidate>
          <DialogHeader>
            <DialogTitle>{t("calendar.newEvent")}</DialogTitle>
            <DialogDescription>{t("calendar.newEventDescription")}</DialogDescription>
          </DialogHeader>

          <FormField id="event-title" label={t("calendar.fieldTitle")} error={error}>
            <Input
              id="event-title"
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setError(undefined)
              }}
              placeholder={t("calendar.fieldTitlePlaceholder")}
              aria-invalid={!!error}
              aria-describedby={error ? "event-title-error" : undefined}
              className={controlClass}
              maxLength={120}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField id="event-date" label={t("calendar.fieldDate")}>
              <Input
                id="event-date"
                type="date"
                value={dateValue}
                min={now ? toDateKey(now) : undefined}
                onChange={(e) => setDate(e.target.value)}
                className={controlClass}
              />
            </FormField>
            <FormField id="event-time" label={t("calendar.fieldTime")}>
              <Input
                id="event-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={controlClass}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField id="event-category" label={t("calendar.fieldCategory")}>
              <Select value={category} onValueChange={(v) => setCategory(v as EventCategory)}>
                <SelectTrigger id="event-category" className={cn(controlClass, "w-full")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EVENT_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      <span className={cn("size-2 rounded-full", EVENT_CATEGORY_STYLE[c].bar)} aria-hidden />
                      {t(`calendar.category.${c}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField id="event-duration" label={t("calendar.fieldDuration")}>
              <Select value={String(duration)} onValueChange={(v) => setDuration(Number(v))}>
                <SelectTrigger id="event-duration" className={cn(controlClass, "w-full")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DURATIONS.map((d) => (
                    <SelectItem key={d} value={String(d)}>
                      {t("calendar.minutes", { count: d })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <FormField id="event-location" label={t("calendar.fieldLocation")} hint={t("tasks.optional")}>
            <Input
              id="event-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={t("calendar.fieldLocationPlaceholder")}
              className={controlClass}
              maxLength={120}
            />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" size="lg">
              {t("calendar.addEvent")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
