"use client"

import { AnimatePresence } from "framer-motion"
import { CircleCheck, ListTodo, Plus } from "lucide-react"
import { useState } from "react"
import { EmptyState } from "@/components/common/empty-state"
import { PageHeader } from "@/components/common/page-header"
import { WidgetSkeleton } from "@/components/common/widget-skeleton"
import { useDialogs } from "@/components/providers/dialogs-provider"
import { TaskItem } from "@/components/tasks/task-item"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAppData } from "@/hooks/use-app-data"
import { useNow } from "@/hooks/use-now"
import { useI18n } from "@/i18n/use-i18n"
import type { TranslationKey } from "@/i18n"
import { filterTasks, getDailyProgress, type TaskFilter } from "@/lib/selectors"

const FILTERS: { value: TaskFilter; label: TranslationKey }[] = [
  { value: "today", label: "tasks.filterToday" },
  { value: "upcoming", label: "tasks.filterUpcoming" },
  { value: "completed", label: "tasks.filterCompleted" },
  { value: "all", label: "tasks.filterAll" },
]

export function TasksView() {
  const { t } = useI18n()
  const { openDialog } = useDialogs()
  const data = useAppData()
  const now = useNow()
  const [filter, setFilter] = useState<TaskFilter>("today")

  const addButton = (
    <Button size="lg" onClick={() => openDialog({ type: "task" })}>
      <Plus aria-hidden />
      {t("tasks.add")}
    </Button>
  )

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader title={t("tasks.title")} description={t("tasks.subtitle")} actions={addButton} />
      {!data || !now ? (
        <WidgetSkeleton rows={6} />
      ) : (
        <TasksContent filter={filter} onFilterChange={setFilter} data={data} now={now} />
      )}
    </div>
  )
}

function TasksContent({
  filter,
  onFilterChange,
  data,
  now,
}: {
  filter: TaskFilter
  onFilterChange: (f: TaskFilter) => void
  data: NonNullable<ReturnType<typeof useAppData>>
  now: Date
}) {
  const { t } = useI18n()
  const { openDialog } = useDialogs()
  const tasks = filterTasks(data.tasks, filter, now)
  const counts = Object.fromEntries(FILTERS.map((f) => [f.value, filterTasks(data.tasks, f.value, now).length])) as Record<TaskFilter, number>
  const progress = getDailyProgress(data.tasks, now)

  return (
    <div className="flex flex-col gap-4 rounded-2xl border bg-card p-3 shadow-card sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={filter} onValueChange={(v) => onFilterChange(v as TaskFilter)} className="scrollbar-thin -mx-1 min-w-0 overflow-x-auto px-1">
          <TabsList className="h-9 w-max min-w-full sm:min-w-0">
            {FILTERS.map((f) => (
              <TabsTrigger key={f.value} value={f.value} className="gap-1.5 px-2.5 text-xs sm:text-sm">
                {t(f.label)}
                <span className="text-[11px] text-muted-foreground tabular-nums">{counts[f.value]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {filter === "today" && progress.total > 0 && (
          <p className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
            <CircleCheck className="size-3.5 text-success" aria-hidden />
            {t("dashboard.dailyCompleted", { done: progress.done, total: progress.total })} · {progress.percent}%
          </p>
        )}
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          size="md"
          icon={ListTodo}
          title={filter === "today" ? t("tasks.emptyToday") : t("tasks.emptyFilter")}
          description={filter === "today" ? t("tasks.emptyTodayHint") : t("tasks.emptyFilterHint")}
          action={
            filter !== "completed" && (
              <Button onClick={() => openDialog({ type: "task" })}>
                <Plus aria-hidden />
                {t("tasks.add")}
              </Button>
            )
          }
        />
      ) : (
        <ul className="flex flex-col" aria-live="polite">
          <AnimatePresence initial={false} mode="popLayout">
            {tasks.map((task) => (
              <TaskItem key={task.id} task={task} now={now} showDate={filter !== "today"} />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  )
}
