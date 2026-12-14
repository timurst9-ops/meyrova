"use client"

import { ArrowUpRight, BarChart3, Info, LineChart as LineIcon, PieChart as PieIcon, Scale, TrendingUp, Wallet } from "lucide-react"
import { useState } from "react"
import { EmptyState } from "@/components/common/empty-state"
import { SegmentedControl } from "@/components/common/segmented-control"
import { WidgetCard } from "@/components/common/widget-card"
import { WidgetSkeleton } from "@/components/common/widget-skeleton"
import { CashflowChart, TrendChart } from "@/components/finance/analytics-charts"
import { CategoryBreakdown } from "@/components/finance/category-breakdown"
import { FinanceHeader } from "@/components/finance/finance-header"
import { StatDelta } from "@/components/finance/stat-delta"
import { useAppData } from "@/hooks/use-app-data"
import { useNow } from "@/hooks/use-now"
import { useI18n } from "@/i18n/use-i18n"
import { ACCOUNT_TYPE_STYLE } from "@/lib/categories"
import {
  ANALYTICS_PERIODS,
  elapsedDays,
  getAccountSummaries,
  getPeriodAnalytics,
  percentChange,
  type AnalyticsPeriod,
} from "@/lib/finance"
import { formatDate, formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"
import { SummaryCard } from "./finance-view"

export function FinanceAnalyticsView() {
  const { t, locale } = useI18n()
  const data = useAppData()
  const now = useNow()
  const [period, setPeriod] = useState<AnalyticsPeriod>("month")

  const periodControl = (
    <SegmentedControl
      label={t("analytics.period")}
      value={period}
      onChange={setPeriod}
      className="sm:w-auto"
      options={ANALYTICS_PERIODS.map((p) => ({ value: p, label: t(`analytics.${p}`) }))}
    />
  )
  const header = <FinanceHeader title={t("analytics.title")} description={t("analytics.subtitle")} actions={periodControl} />

  if (!data || !now) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <WidgetSkeleton key={i} rows={1} />)}
        </div>
        <WidgetSkeleton rows={6} />
      </div>
    )
  }

  const a = getPeriodAnalytics(data, period, now)
  const { accounts, totalUZS } = getAccountSummaries(data)
  const rangeLabel = `${formatDate(a.range.start, "d MMM yyyy", locale)} — ${formatDate(a.range.end, "d MMM yyyy", locale)}`
  const avg = Math.round(a.expenses / elapsedDays(a.range, now))
  const empty = a.income === 0 && a.expenses === 0
  const maxBalance = Math.max(1, ...accounts.map((x) => Math.abs(x.balanceUZS)))

  return (
    <div className="flex flex-col gap-6">
      {header}

      <p className="-mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{rangeLabel}</span>
        <span className="inline-flex items-center gap-1">
          <Info className="size-3.5" aria-hidden />
          {t("analytics.transfersExcluded")}
        </span>
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard index={0} icon={TrendingUp} label={t("finance.income")} value={formatMoney(a.income, locale)} tint="var(--chart-3)">
          <StatDelta value={percentChange(a.income, a.prevIncome)} goodWhenUp label={t("analytics.vsPrevious")} />
        </SummaryCard>
        <SummaryCard index={1} icon={ArrowUpRight} label={t("finance.expenses")} value={formatMoney(a.expenses, locale)} tint="var(--chart-5)">
          <StatDelta value={percentChange(a.expenses, a.prevExpenses)} goodWhenUp={false} label={t("analytics.vsPrevious")} />
        </SummaryCard>
        <SummaryCard index={2} icon={Scale} label={t("analytics.net")} value={formatMoney(a.net, locale, { signed: true })} tint="var(--chart-1)">
          <span className="text-xs text-muted-foreground">
            {t("finance.savingsRate")}: <span className="font-medium text-foreground">{a.savingsRate}%</span>
          </span>
        </SummaryCard>
        <SummaryCard index={3} icon={Wallet} label={t("accounts.total")} value={formatMoney(totalUZS, locale)} tint="var(--chart-4)">
          <span className="text-xs text-muted-foreground">{t("analytics.avgDaily", { amount: formatMoney(avg, locale) })}</span>
        </SummaryCard>
      </div>

      {empty ? (
        <EmptyState size="md" icon={BarChart3} title={t("analytics.noData")} description={t("analytics.noDataHint")} />
      ) : (
        <>
          <WidgetCard title={t("analytics.cashflow")} icon={BarChart3} index={4}>
            <CashflowChart analytics={a} />
          </WidgetCard>

          <div className="grid gap-4 xl:grid-cols-12">
            <WidgetCard title={t("analytics.trend")} icon={LineIcon} index={5} className="xl:col-span-7">
              <TrendChart analytics={a} />
            </WidgetCard>
            <WidgetCard title={t("finance.byCategory")} icon={PieIcon} index={6} className="xl:col-span-5">
              {a.byCategory.length === 0 ? (
                <EmptyState icon={PieIcon} title={t("finance.empty")} />
              ) : (
                <CategoryBreakdown summary={a} />
              )}
            </WidgetCard>
          </div>
        </>
      )}

      <WidgetCard title={t("analytics.balances")} icon={Wallet} index={7}>
        <ul className="flex flex-col gap-3">
          {accounts.map((x) => {
            const style = ACCOUNT_TYPE_STYLE[x.account.type]
            return (
              <li key={x.account.id} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 max-sm:grid-cols-[minmax(0,1fr)_auto]">
                <span className="flex min-w-0 items-center gap-2 text-sm">
                  <style.icon className="size-4 shrink-0" style={{ color: style.color }} aria-hidden />
                  <span className="truncate">{x.account.name}</span>
                </span>
                <span className="h-2 overflow-hidden rounded-full bg-muted max-sm:order-last max-sm:col-span-2" aria-hidden>
                  <span
                    className="block h-full rounded-full transition-[width] duration-700"
                    style={{ width: `${(Math.abs(x.balanceUZS) / maxBalance) * 100}%`, backgroundColor: x.balanceUZS < 0 ? "var(--destructive)" : style.color }}
                  />
                </span>
                <span className={cn("text-right text-sm font-medium tabular-nums", x.balance < 0 && "text-destructive")}>
                  {formatMoney(x.balance, locale, { currency: x.account.currency })}
                </span>
              </li>
            )
          })}
        </ul>
      </WidgetCard>
    </div>
  )
}
