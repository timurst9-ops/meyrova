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
import { addTask } from "@/lib/app-store"
import { PRIORITY_STYLE, TASK_CATEGORIES, TASK_CATEGORY_STYLE, TASK_PRIORITIES } from "@/lib/categories"
import { toDateKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import type { TaskCategory, TaskPriority } from "@/types"

interface TaskDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TaskDialog({ open, onOpenChange }: TaskDialogProps) {
  const { t } = useI18n()
  const now = useNow()
  const [title, setTitle] = useState("")
  const [category, setCategory] = useState<TaskCategory>("work")
  const [priority, setPriority] = useState<TaskPriority>("medium")
  const [dueDate, setDueDate] = useState<string | null>(null)
  const [time, setTime] = useState("")
  const [error, setError] = useState<string>()

  const dateValue = dueDate ?? (now ? toDateKey(now) : "")

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) {
      setError(t("tasks.titleRequired"))
      return
    }
    addTask({
      title: title.trim(),
      category,
      priority,
      dueDate: dateValue || toDateKey(new Date()),
      time: time || undefined,
    })
    toast.success(t("tasks.created"), { description: title.trim() })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-5" noValidate>
          <DialogHeader>
            <DialogTitle>{t("tasks.new")}</DialogTitle>
            <DialogDescription>{t("tasks.newDescription")}</DialogDescription>
          </DialogHeader>

          <FormField id="task-title" label={t("tasks.fieldTitle")} error={error}>
            <Input
              id="task-title"
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setError(undefined)
              }}
              placeholder={t("tasks.fieldTitlePlaceholder")}
              aria-invalid={!!error}
              aria-describedby={error ? "task-title-error" : undefined}
              className={controlClass}
              maxLength={120}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField id="task-category" label={t("tasks.fieldCategory")}>
              <Select value={category} onValueChange={(v) => setCategory(v as TaskCategory)}>
                <SelectTrigger id="task-category" className={cn(controlClass, "w-full")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TASK_CATEGORIES.map((c) => {
                    const Icon = TASK_CATEGORY_STYLE[c].icon
                    return (
                      <SelectItem key={c} value={c}>
                        <Icon className="text-muted-foreground" aria-hidden />
                        {t(`tasks.category.${c}`)}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </FormField>
            <FormField id="task-priority" label={t("tasks.fieldPriority")}>
              <Select value={priority} onValueChange={(v) => setPriority(v as TaskPriority)}>
                <SelectTrigger id="task-priority" className={cn(controlClass, "w-full")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TASK_PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>
                      <span className={cn("size-2 rounded-full", PRIORITY_STYLE[p])} aria-hidden />
                      {t(`tasks.priority.${p}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField id="task-date" label={t("tasks.fieldDate")}>
              <Input
                id="task-date"
                type="date"
                value={dateValue}
                onChange={(e) => setDueDate(e.target.value)}
                className={controlClass}
              />
            </FormField>
            <FormField id="task-time" label={t("tasks.fieldTime")} hint={t("tasks.optional")}>
              <Input
                id="task-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={controlClass}
              />
            </FormField>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" size="lg">
              {t("tasks.add")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
