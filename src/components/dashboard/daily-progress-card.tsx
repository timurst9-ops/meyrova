"use client"

import { ProgressRing } from "@/components/common/progress-ring"
import { WidgetCard } from "@/components/common/widget-card"
import { useI18n } from "@/i18n/use-i18n"
import type { DailyProgress } from "@/lib/selectors"

export function DailyProgressCard({ progress }: { progress: DailyProgress }) {
  const { t } = useI18n()
  const hint =
    progress.total === 0
      ? t("dashboard.hintNone")
      : progress.done === progress.total
        ? t("dashboard.hintDone")
        : progress.percent < 25
          ? t("dashboard.hintStart")
          : t("dashboard.hintGoing")

  return (
    <WidgetCard title={t("dashboard.dailyProgress")} index={1}>
      <div className="flex flex-1 items-center gap-5">
        <ProgressRing value={progress.percent} size={112} stroke={10} label={t("dashboard.dailyProgress")}>
          <span className="text-2xl font-semibold tracking-tight tabular-nums">{progress.percent}%</span>
        </ProgressRing>
        <div className="min-w-0">
          <p className="text-sm font-medium">
            {t("dashboard.dailyCompleted", { done: progress.done, total: progress.total })}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
        </div>
      </div>
    </WidgetCard>
  )
}
