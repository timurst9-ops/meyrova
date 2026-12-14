"use client"

import { AnimatePresence } from "framer-motion"
import { ArrowDownLeft, ArrowUpRight, PieChart as PieIcon, Receipt, Scale, TrendingUp, Wallet, type LucideIcon } from "lucide-react"
import { useState, type ReactNode } from "react"
import { EmptyState } from "@/components/common/empty-state"
import { PageHeader } from "@/components/common/page-header"
import { WidgetCard } from "@/components/common/widget-card"
import { WidgetSkeleton } from "@/components/common/widget-skeleton"
import { CategoryBreakdown } from "@/components/finance/category-breakdown"
import { SpendingChart } from "@/components/finance/spending-chart"
import { StatDelta } from "@/components/finance/stat-delta"
import { TransactionItem } from "@/components/finance/transaction-item"
import { useDialogs } from "@/components/providers/dialogs-provider"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAppData } from "@/hooks/use-app-data"
import { useNow } from "@/hooks/use-now"
import { useI18n } from "@/i18n/use-i18n"
import { capitalize, formatDate, formatMoney } from "@/lib/format"
import { getMonthSummary, percentChange } from "@/lib/selectors"
import { cn } from "@/lib/utils"
import type { TransactionType } from "@/types"

function SummaryCard({ icon: Icon, label, value, tint, children, index }: { icon: LucideIcon; label: string; value: string; tint: string; children?: ReactNode; index: number }) {
  return (
    <WidgetCard index={index}>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span
          className="flex size-7 items-center justify-center rounded-lg"
          style={{ backgroundColor: `color-mix(in oklch, ${tint} 14%, transparent)`, color: tint }}
        >
          <Icon className="size-3.5" aria-hidden />
        </span>
        {label}
      </div>
      <p className="mt-3 truncate text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</p>
      <div className="mt-1.5 min-h-5">{children}</div>
    </WidgetCard>
  )
}

export function FinanceView() {
  const { t, locale } = useI18n()
  const { openDialog } = useDialogs()
  const data = useAppData()
  const now = useNow()
  const [filter, setFilter] = useState<"all" | TransactionType>("all")

  const actions = (
    <>
      <Button size="lg" variant="outline" onClick={() => openDialog({ type: "transaction", transactionType: "income" })}>
        <ArrowDownLeft aria-hidden />
        {t("finance.addIncome")}
      </Button>
      <Button size="lg" onClick={() => openDialog({ type: "transaction", transactionType: "expense" })}>
        <ArrowUpRight aria-hidden />
        {t("finance.addExpense")}
      </Button>
    </>
  )

  if (!data || !now) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("finance.title")} description={t("finance.subtitle")} actions={actions} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <WidgetSkeleton key={i} rows={1} />)}
        </div>
        <WidgetSkeleton rows={5} />
      </div>
    )
  }

  const summary = getMonthSummary(data.transactions, now, data.profile.monthlyBudget)
  const month = capitalize(formatDate(now, "LLLL yyyy", locale))
  const list = data.transactions.filter((tx) => filter === "all" || tx.type === filter).slice(0, 30)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("finance.title")} description={`${t("finance.subtitle")} · ${month}`} actions={actions} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard index={0} icon={Scale} label={t("finance.balance")} value={formatMoney(summary.balance, locale)} tint="var(--chart-1)">
          <span className="text-xs text-muted-foreground">
            {t("finance.savingsRate")}: <span className="font-medium text-foreground">{summary.savingsRate}%</span>
          </span>
        </SummaryCard>
        <SummaryCard index={1} icon={TrendingUp} label={t("finance.income")} value={formatMoney(summary.income, locale)} tint="var(--chart-3)">
          <StatDelta value={percentChange(summary.income, summary.prevIncome)} goodWhenUp label={t("finance.vsLastMonth")} />
        </SummaryCard>
        <SummaryCard index={2} icon={ArrowUpRight} label={t("finance.expenses")} value={formatMoney(summary.expenses, locale)} tint="var(--chart-5)">
          <StatDelta value={percentChange(summary.expenses, summary.prevExpenses)} goodWhenUp={false} label={t("finance.vsLastMonth")} />
        </SummaryCard>
        <SummaryCard index={3} icon={Wallet} label={t("finance.budget")} value={formatMoney(data.profile.monthlyBudget, locale)} tint="var(--chart-4)">
          <div className="flex items-center gap-2">
            <Progress value={Math.min(100, summary.budgetUsed)} className={cn("h-1.5 flex-1", summary.budgetUsed > 100 && "[&>[data-slot=progress-indicator]]:bg-destructive")} aria-label={t("finance.budgetUsed", { percent: summary.budgetUsed })} />
            <span className="text-xs text-muted-foreground tabular-nums">{summary.budgetUsed}%</span>
          </div>
        </SummaryCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <WidgetCard title={t("finance.dailySpending")} icon={TrendingUp} index={4} className="xl:col-span-7">
          <SpendingChart daily={summary.daily} height={240} />
        </WidgetCard>
        <WidgetCard title={t("finance.byCategory")} icon={PieIcon} index={5} className="xl:col-span-5">
          {summary.byCategory.length === 0 ? (
            <EmptyState icon={PieIcon} title={t("finance.empty")} description={t("finance.emptyHint")} />
          ) : (
            <CategoryBreakdown summary={summary} />
          )}
        </WidgetCard>
      </div>

      <WidgetCard
        title={t("dashboard.recentTransactions")}
        icon={Receipt}
        index={6}
        action={
          <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
            <TabsList className="h-8">
              <TabsTrigger value="all" className="px-2 text-xs">{t("finance.all")}</TabsTrigger>
              <TabsTrigger value="income" className="px-2 text-xs">{t("finance.income")}</TabsTrigger>
              <TabsTrigger value="expense" className="px-2 text-xs">{t("finance.expenses")}</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      >
        {list.length === 0 ? (
          <EmptyState
            size="md"
            icon={Receipt}
            title={t("finance.empty")}
            description={t("finance.emptyHint")}
            action={
              <Button onClick={() => openDialog({ type: "transaction" })}>
                {t("finance.addTransaction")}
              </Button>
            }
          />
        ) : (
          <ul className="-mx-2 flex flex-col">
            <AnimatePresence initial={false} mode="popLayout">
              {list.map((tx) => (
                <TransactionItem key={tx.id} tx={tx} deletable />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </WidgetCard>
    </div>
  )
}
