"use client"

import { AnimatePresence } from "framer-motion"
import { ArrowRight, ListTodo, Plus, SquareCheckBig } from "lucide-react"
import Link from "next/link"
import { EmptyState } from "@/components/common/empty-state"
import { WidgetCard } from "@/components/common/widget-card"
import { useDialogs } from "@/components/providers/dialogs-provider"
import { TaskItem } from "@/components/tasks/task-item"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n/use-i18n"
import type { Task } from "@/types"

export function TodayTasksWidget({ tasks, now }: { tasks: Task[]; now: Date }) {
  const { t } = useI18n()
  const { openDialog } = useDialogs()

  return (
    <WidgetCard
      title={t("dashboard.todayTasks")}
      icon={SquareCheckBig}
      index={3}
      action={
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" onClick={() => openDialog({ type: "task" })} aria-label={t("tasks.add")}>
            <Plus aria-hidden />
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/tasks">
              {t("dashboard.viewAll")}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      }
    >
      {tasks.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title={t("tasks.emptyToday")}
          description={t("tasks.emptyTodayHint")}
          action={
            <Button size="sm" onClick={() => openDialog({ type: "task" })}>
              <Plus aria-hidden />
              {t("tasks.add")}
            </Button>
          }
        />
      ) : (
        <ul className="-mx-2 flex flex-col">
          <AnimatePresence initial={false}>
            {tasks.map((task) => (
              <TaskItem key={task.id} task={task} now={now} />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </WidgetCard>
  )
}
