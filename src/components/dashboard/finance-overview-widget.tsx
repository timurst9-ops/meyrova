"use client"

import { ArrowRight, Wallet } from "lucide-react"
import Link from "next/link"
import { WidgetCard } from "@/components/common/widget-card"
import { SpendingChart } from "@/components/finance/spending-chart"
import { StatDelta } from "@/components/finance/stat-delta"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { useI18n } from "@/i18n/use-i18n"
import { formatMoney } from "@/lib/format"
import { percentChange, type MonthSummary } from "@/lib/selectors"
import { cn } from "@/lib/utils"

export function FinanceOverviewWidget({ summary, budget }: { summary: MonthSummary; budget: number }) {
  const { t, locale } = useI18n()
  const overBudget = summary.budgetUsed > 100

  return (
    <WidgetCard
      title={t("dashboard.financeOverview")}
      icon={Wallet}
      index={5}
      action={
        <Button variant="ghost" size="sm" asChild>
          <Link href="/finance">
            {t("dashboard.open")}
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{t("finance.balance")}</p>
          <p className={cn("mt-1 truncate text-2xl font-semibold tracking-tight tabular-nums", summary.balance < 0 && "text-destructive")}>
            {formatMoney(summary.balance, locale)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("finance.savingsRate")}: <span className="font-medium text-foreground tabular-nums">{summary.savingsRate}%</span>
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{t("finance.income")}</p>
          <p className="mt-1 truncate text-lg font-semibold tabular-nums text-success">{formatMoney(summary.income, locale)}</p>
          <StatDelta value={percentChange(summary.income, summary.prevIncome)} goodWhenUp label={t("finance.vsLastMonth")} />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{t("finance.expenses")}</p>
          <p className="mt-1 truncate text-lg font-semibold tabular-nums">{formatMoney(summary.expenses, locale)}</p>
          <StatDelta value={percentChange(summary.expenses, summary.prevExpenses)} goodWhenUp={false} label={t("finance.vsLastMonth")} />
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">
            {t("finance.budget")}: {formatMoney(budget, locale)}
          </span>
          <span className={cn("font-medium tabular-nums", overBudget ? "text-destructive" : "text-foreground")}>
            {t("finance.budgetUsed", { percent: summary.budgetUsed })}
          </span>
        </div>
        <Progress
          value={Math.min(100, summary.budgetUsed)}
          aria-label={t("finance.budgetUsed", { percent: summary.budgetUsed })}
          className={cn("h-1.5", overBudget && "[&>[data-slot=progress-indicator]]:bg-destructive")}
        />
      </div>

      <div className="mt-5">
        <p className="mb-2 text-xs text-muted-foreground">{t("finance.dailySpending")}</p>
        <SpendingChart daily={summary.daily} height={170} />
      </div>
    </WidgetCard>
  )
}
