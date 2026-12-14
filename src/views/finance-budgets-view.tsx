"use client"

import { AlertTriangle, MoreHorizontal, Pencil, PiggyBank, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { EmptyState } from "@/components/common/empty-state"
import { ProgressRing } from "@/components/common/progress-ring"
import { WidgetCard } from "@/components/common/widget-card"
import { WidgetSkeleton } from "@/components/common/widget-skeleton"
import { BudgetLevelBadge, BudgetRow } from "@/components/finance/budget-row"
import { FinanceHeader } from "@/components/finance/finance-header"
import { useDialogs } from "@/components/providers/dialogs-context"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAppData } from "@/hooks/use-app-data"
import { useNow } from "@/hooks/use-now"
import { useI18n } from "@/i18n/use-i18n"
import { removeCategoryBudget } from "@/lib/app-store"
import { EXPENSE_CATEGORIES } from "@/lib/categories"
import { getBudgetStatuses, type BudgetStatus } from "@/lib/finance"
import { capitalize, formatDate, formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ExpenseCategory } from "@/types"

export function FinanceBudgetsView() {
  const { t, locale } = useI18n()
  const { openDialog } = useDialogs()
  const data = useAppData()
  const now = useNow()

  const header = (
    <FinanceHeader
      title={t("budgets.title")}
      description={t("budgets.subtitle")}
      actions={
        <Button size="lg" onClick={() => openDialog({ type: "budget" })}>
          <Plus aria-hidden />
          {t("budgets.addLimit")}
        </Button>
      }
    />
  )

  if (!data || !now) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <WidgetSkeleton rows={2} />
        <WidgetSkeleton rows={5} />
      </div>
    )
  }

  const { overall, categories } = getBudgetStatuses(data, now)
  const attention = [overall, ...categories].filter((s) => s.limit > 0 && s.level !== "ok")
  const unlimited = EXPENSE_CATEGORIES.filter((c) => !data.budgets.some((b) => b.category === c)) as ExpenseCategory[]
  const month = capitalize(formatDate(now, "LLLL yyyy", locale))

  function remove(status: BudgetStatus) {
    if (!status.category) return
    const undo = removeCategoryBudget(status.category)
    toast(t("budgets.removed"), { description: t(`finance.category.${status.category}`), action: { label: t("tasks.undo"), onClick: undo } })
  }

  return (
    <div className="flex flex-col gap-6">
      {header}

      {attention.length > 0 && (
        <div
          role="status"
          className={cn(
            "flex items-start gap-3 rounded-2xl border p-4 text-sm",
            attention.some((s) => s.level === "exceeded")
              ? "border-destructive/30 bg-destructive/8"
              : "border-warning/30 bg-warning/10",
          )}
        >
          <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", attention.some((s) => s.level === "exceeded") ? "text-destructive" : "text-warning")} aria-hidden />
          <div>
            <p className="font-medium">{t("budgets.banner", { count: attention.length })}</p>
            <p className="mt-0.5 text-muted-foreground">
              {attention
                .map((s) => `${s.category ? t(`finance.category.${s.category}`) : t("budgets.overall")} — ${s.percent}%`)
                .join(" · ")}
            </p>
          </div>
        </div>
      )}

      <WidgetCard
        title={`${t("budgets.monthly")} · ${month}`}
        icon={PiggyBank}
        index={0}
        action={
          <Button variant="ghost" size="sm" onClick={() => openDialog({ type: "monthlyBudget" })}>
            <Pencil aria-hidden />
            {t("budgets.editMonthly")}
          </Button>
        }
      >
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <ProgressRing
            value={Math.min(100, overall.percent)}
            size={120}
            stroke={10}
            color={overall.level === "exceeded" ? "var(--destructive)" : overall.level === "warning" ? "var(--warning)" : undefined}
            label={t("finance.budgetUsed", { percent: overall.percent })}
          >
            <span className="text-2xl font-semibold tabular-nums">{overall.percent}%</span>
          </ProgressRing>
          <div className="grid w-full flex-1 gap-4 sm:grid-cols-3">
            <Stat label={t("budgets.fieldLimit")} value={formatMoney(overall.limit, locale)} />
            <Stat label={t("finance.expenses")} value={formatMoney(overall.spent, locale)} />
            <Stat
              label={overall.remaining >= 0 ? t("budgets.remaining", { amount: "" }).trim() : t("budgets.over", { amount: "" }).trim()}
              value={formatMoney(Math.abs(overall.remaining), locale)}
              tone={overall.remaining < 0 ? "text-destructive" : undefined}
            />
            <div className="sm:col-span-3">
              <BudgetLevelBadge level={overall.level} />
              <p className="mt-1 text-xs text-muted-foreground">{t("budgets.bannerHint")}</p>
            </div>
          </div>
        </div>
      </WidgetCard>

      <WidgetCard title={t("budgets.categoryLimits")} icon={PiggyBank} index={1}>
        {categories.length === 0 ? (
          <EmptyState
            size="md"
            icon={PiggyBank}
            title={t("budgets.empty")}
            description={t("budgets.emptyHint")}
            action={<Button onClick={() => openDialog({ type: "budget" })}>{t("budgets.addLimit")}</Button>}
          />
        ) : (
          <ul className="flex flex-col gap-5">
            {categories.map((s) => (
              <li key={s.category}>
                <BudgetRow
                  status={s}
                  action={
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={`${t("budgets.actions")}: ${t(`finance.category.${s.category!}`)}`}>
                          <MoreHorizontal aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onSelect={() => openDialog({ type: "budget", category: s.category! })}>
                          <Pencil aria-hidden />
                          {t("budgets.editLimit")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => remove(s)}>
                          <Trash2 aria-hidden />
                          {t("budgets.remove")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  }
                />
              </li>
            ))}
          </ul>
        )}
        {unlimited.length > 0 && categories.length > 0 && (
          <div className="mt-6 border-t pt-4">
            <p className="mb-2 text-xs text-muted-foreground">{t("budgets.unlimited")}</p>
            <div className="flex flex-wrap gap-2">
              {unlimited.map((c) => (
                <Button key={c} variant="outline" size="sm" onClick={() => openDialog({ type: "budget", category: c })} aria-label={`${t("budgets.addLimit")}: ${t(`finance.category.${c}`)}`}>
                  <Plus aria-hidden />
                  {t(`finance.category.${c}`)}
                </Button>
              ))}
            </div>
          </div>
        )}
      </WidgetCard>
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 truncate text-lg font-semibold tabular-nums", tone)}>{value}</p>
    </div>
  )
}
