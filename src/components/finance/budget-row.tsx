"use client"

import { AlertTriangle, CircleCheck, OctagonAlert } from "lucide-react"
import type { ReactNode } from "react"
import { Progress } from "@/components/ui/progress"
import { useI18n } from "@/i18n/use-i18n"
import { TRANSACTION_CATEGORY_STYLE } from "@/lib/categories"
import type { BudgetLevel, BudgetStatus } from "@/lib/finance"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

export const LEVEL_STYLE: Record<BudgetLevel, { text: string; bar: string; icon: typeof CircleCheck; label: "budgets.statusOk" | "budgets.statusWarning" | "budgets.statusExceeded" }> = {
  ok: { text: "text-success", bar: "", icon: CircleCheck, label: "budgets.statusOk" },
  warning: { text: "text-warning", bar: "[&>[data-slot=progress-indicator]]:bg-warning", icon: AlertTriangle, label: "budgets.statusWarning" },
  exceeded: { text: "text-destructive", bar: "[&>[data-slot=progress-indicator]]:bg-destructive", icon: OctagonAlert, label: "budgets.statusExceeded" },
}

export function BudgetLevelBadge({ level }: { level: BudgetLevel }) {
  const { t } = useI18n()
  const style = LEVEL_STYLE[level]
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium", style.text)}>
      <style.icon className="size-3.5" aria-hidden />
      {t(style.label)}
    </span>
  )
}

/** One budget line: name, spent of limit, progress bar with 80/100% colouring. */
export function BudgetRow({ status, action, compact }: { status: BudgetStatus; action?: ReactNode; compact?: boolean }) {
  const { t, locale } = useI18n()
  const name = status.category ? t(`finance.category.${status.category}`) : t("budgets.overall")
  const style = status.category ? TRANSACTION_CATEGORY_STYLE[status.category] : null
  const level = LEVEL_STYLE[status.level]
  return (
    <div className="flex items-center gap-3">
      {style && !compact && (
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `color-mix(in oklch, ${style.color} 14%, transparent)`, color: style.color }}
        >
          <style.icon className="size-4" aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className={cn("shrink-0 text-xs font-medium tabular-nums", status.level === "ok" ? "text-muted-foreground" : level.text)}>
            {status.percent}%
          </p>
        </div>
        <Progress
          value={Math.min(100, status.percent)}
          aria-label={`${name}: ${status.percent}%`}
          className={cn("h-1.5", level.bar)}
        />
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate tabular-nums">
            {t("budgets.spentOf", { spent: formatMoney(status.spent, locale), limit: formatMoney(status.limit, locale) })}
          </span>
          <span className={cn("shrink-0 tabular-nums", status.remaining < 0 && "text-destructive")}>
            {status.remaining >= 0
              ? t("budgets.remaining", { amount: formatMoney(status.remaining, locale) })
              : t("budgets.over", { amount: formatMoney(-status.remaining, locale) })}
          </span>
        </div>
      </div>
      {action}
    </div>
  )
}
