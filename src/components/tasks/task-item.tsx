"use client"

import { motion } from "framer-motion"
import { Clock, Ellipsis, Gauge, Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Slider } from "@/components/ui/slider"
import { useI18n } from "@/i18n/use-i18n"
import { deleteTask, setTaskCompleted, setTaskProgress } from "@/lib/app-store"
import { PRIORITY_STYLE, TASK_CATEGORY_STYLE } from "@/lib/categories"
import { fromDateKey } from "@/lib/dates"
import { formatRelativeDay } from "@/lib/format"
import { isOverdue } from "@/lib/selectors"
import { cn } from "@/lib/utils"
import type { Task } from "@/types"

const PRESETS = [0, 25, 50, 75, 100]

interface TaskItemProps {
  task: Task
  now: Date
  /** Show the due date (for lists that span several days). */
  showDate?: boolean
}

export function TaskItem({ task, now, showDate }: TaskItemProps) {
  const { t, locale } = useI18n()
  const [draft, setDraft] = useState<number | null>(null)
  const overdue = isOverdue(task, now)
  const category = TASK_CATEGORY_STYLE[task.category]
  const progress = draft ?? task.progress

  function toggle(checked: boolean) {
    setTaskCompleted(task.id, checked)
    if (checked) toast.success(t("tasks.completed"), { description: task.title })
    else toast(t("tasks.reopened"), { description: task.title })
  }

  function remove() {
    const undo = deleteTask(task.id)
    toast(t("tasks.deleted"), {
      description: task.title,
      action: { label: t("tasks.undo"), onClick: undo },
    })
  }

  function commitProgress(value: number) {
    setDraft(null)
    if (value === task.progress) return
    setTaskProgress(task.id, value)
    toast(t("tasks.progressUpdated", { value }), { description: task.title })
  }

  const dateLabel = formatRelativeDay(fromDateKey(task.dueDate), locale, {
    today: t("common.today"),
    tomorrow: t("calendar.tomorrow"),
  })

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -12, transition: { duration: 0.18 } }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="group flex items-start gap-3 rounded-xl border border-transparent px-2 py-2.5 transition-colors hover:border-border hover:bg-muted/40"
    >
      <Checkbox
        checked={task.completed}
        onCheckedChange={(checked) => toggle(checked === true)}
        aria-label={task.completed ? t("tasks.markIncomplete", { title: task.title }) : t("tasks.markComplete", { title: task.title })}
        className="mt-0.5 size-5 rounded-md"
      />
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate text-sm font-medium transition-colors",
            task.completed && "text-muted-foreground line-through decoration-muted-foreground/50",
          )}
        >
          {task.title}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
          <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium", category.className)}>
            <category.icon className="size-3" aria-hidden />
            {t(`tasks.category.${task.category}`)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={cn("size-1.5 rounded-full", PRIORITY_STYLE[task.priority])} aria-hidden />
            {t(`tasks.priority.${task.priority}`)}
          </span>
          {(task.time || showDate || overdue) && (
            <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-destructive")}>
              <Clock className="size-3" aria-hidden />
              {overdue ? `${t("tasks.overdue")} · ${dateLabel}` : [showDate ? dateLabel : null, task.time].filter(Boolean).join(", ")}
            </span>
          )}
        </div>
        {!task.completed && (
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
              <motion.div
                className="h-full rounded-full bg-primary"
                initial={false}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.4, ease: "easeOut" }}
              />
            </div>
            <span className="w-8 text-right text-[11px] text-muted-foreground tabular-nums">{progress}%</span>
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 md:has-aria-expanded:opacity-100">
        {!task.completed && (
          <Popover onOpenChange={(open) => !open && draft !== null && commitProgress(draft)}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`${t("tasks.setProgress")}: ${task.title}`}>
                <Gauge aria-hidden />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{t("tasks.progress")}</p>
                <span className="text-sm font-semibold text-primary tabular-nums">{progress}%</span>
              </div>
              <Slider
                value={[progress]}
                min={0}
                max={100}
                step={5}
                onValueChange={([v]) => setDraft(v)}
                onValueCommit={([v]) => commitProgress(v)}
                aria-label={t("tasks.progress")}
                className="my-2"
              />
              <div className="grid grid-cols-5 gap-1">
                {PRESETS.map((p) => (
                  <Button
                    key={p}
                    variant={progress === p ? "secondary" : "ghost"}
                    size="xs"
                    onClick={() => commitProgress(p)}
                    className="tabular-nums"
                  >
                    {p}%
                  </Button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`${t("tasks.actions")}: ${task.title}`}>
              <Ellipsis aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onSelect={() => toggle(!task.completed)}>
              {task.completed ? t("tasks.reopen") : t("tasks.markDone")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={remove}>
              <Trash2 aria-hidden />
              {t("tasks.delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </motion.li>
  )
}
