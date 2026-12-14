"use client"

import { AnimatePresence } from "framer-motion"
import { ArrowRight, ArrowUpRight, CreditCard, PieChart as PieIcon, PiggyBank, Plus, Receipt, Scale, TrendingUp, Wallet, type LucideIcon } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"
import { EmptyState } from "@/components/common/empty-state"
import { WidgetCard } from "@/components/common/widget-card"
import { WidgetSkeleton } from "@/components/common/widget-skeleton"
import { AccountCard } from "@/components/finance/account-card"
import { BudgetRow } from "@/components/finance/budget-row"
import { CategoryBreakdown } from "@/components/finance/category-breakdown"
import { FinanceHeader } from "@/components/finance/finance-header"
import { SpendingChart } from "@/components/finance/spending-chart"
import { StatDelta } from "@/components/finance/stat-delta"
import { TransactionItem } from "@/components/finance/transaction-item"
import { useDialogs } from "@/components/providers/dialogs-context"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { useAppData } from "@/hooks/use-app-data"
import { useNow } from "@/hooks/use-now"
import { useI18n } from "@/i18n/use-i18n"
import { getAccountSummaries, getBudgetStatuses, getMonthSummary, percentChange } from "@/lib/finance"
import { capitalize, formatDate, formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"
import { LEVEL_STYLE } from "@/components/finance/budget-row"

export function SummaryCard({ icon: Icon, label, value, tint, children, index }: { icon: LucideIcon; label: string; value: string; tint: string; children?: ReactNode; index: number }) {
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
      <p className="mt-3 truncate text-xl font-semibold tracking-tight tabular-nums sm:text-2xl xl:text-xl 2xl:text-2xl" title={value}>{value}</p>
      <div className="mt-1.5 min-h-5">{children}</div>
    </WidgetCard>
  )
}

function OpenLink({ href }: { href: string }) {
  const { t } = useI18n()
  return (
    <Button variant="ghost" size="sm" asChild>
      <Link href={href}>
        {t("dashboard.open")}
        <ArrowRight aria-hidden />
      </Link>
    </Button>
  )
}

export function FinanceView() {
  const { t, locale } = useI18n()
  const { openDialog } = useDialogs()
  const data = useAppData()
  const now = useNow()

  if (!data || !now) {
    return (
      <div className="flex flex-col gap-6">
        <FinanceHeader title={t("finance.title")} description={t("finance.subtitle")} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <WidgetSkeleton key={i} rows={1} />)}
        </div>
        <WidgetSkeleton rows={5} />
      </div>
    )
  }

  const summary = getMonthSummary(data, now)
  const { accounts, totalUZS } = getAccountSummaries(data)
  const budgets = getBudgetStatuses(data, now)
  const month = capitalize(formatDate(now, "LLLL yyyy", locale))
  const recent = data.transactions.slice(0, 8)
  const overall = budgets.overall

  return (
    <div className="flex flex-col gap-6">
      <FinanceHeader title={t("finance.title")} description={`${t("finance.subtitle")} · ${month}`} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard index={0} icon={Wallet} label={t("accounts.total")} value={formatMoney(totalUZS, locale)} tint="var(--chart-1)">
          <span className="text-xs text-muted-foreground">
            {t("financeNav.accounts")}: <span className="font-medium text-foreground">{accounts.length}</span>
          </span>
        </SummaryCard>
        <SummaryCard index={1} icon={TrendingUp} label={t("finance.income")} value={formatMoney(summary.income, locale)} tint="var(--chart-3)">
          <StatDelta value={percentChange(summary.income, summary.prevIncome)} goodWhenUp label={t("finance.vsLastMonth")} />
        </SummaryCard>
        <SummaryCard index={2} icon={ArrowUpRight} label={t("finance.expenses")} value={formatMoney(summary.expenses, locale)} tint="var(--chart-5)">
          <StatDelta value={percentChange(summary.expenses, summary.prevExpenses)} goodWhenUp={false} label={t("finance.vsLastMonth")} />
        </SummaryCard>
        <SummaryCard index={3} icon={Scale} label={t("finance.balance")} value={formatMoney(summary.balance, locale, { signed: true })} tint="var(--chart-4)">
          <span className="text-xs text-muted-foreground">
            {t("finance.savingsRate")}: <span className="font-medium text-foreground">{summary.savingsRate}%</span>
          </span>
        </SummaryCard>
      </div>

      <WidgetCard title={t("accounts.title")} icon={CreditCard} index={4} action={<OpenLink href="/finance/accounts" />}>
        {accounts.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title={t("accounts.empty")}
            description={t("accounts.emptyHint")}
            action={<Button onClick={() => openDialog({ type: "account" })}>{t("accounts.add")}</Button>}
          />
        ) : (
          <div className="scrollbar-thin -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
            {accounts.map((a) => (
              <div key={a.account.id} className="flex-1">
                <AccountCard summary={a} compact />
              </div>
            ))}
            <button
              type="button"
              onClick={() => openDialog({ type: "account" })}
              className="flex min-w-[9rem] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed p-4 text-sm text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <Plus className="size-4" aria-hidden />
              {t("accounts.add")}
            </button>
          </div>
        )}
      </WidgetCard>

      <div className="grid gap-4 xl:grid-cols-12">
        <WidgetCard title={t("finance.dailySpending")} icon={TrendingUp} index={5} className="xl:col-span-7">
          <SpendingChart daily={summary.daily} height={240} />
        </WidgetCard>
        <WidgetCard title={t("finance.byCategory")} icon={PieIcon} index={6} className="xl:col-span-5">
          {summary.byCategory.length === 0 ? (
            <EmptyState icon={PieIcon} title={t("finance.empty")} description={t("finance.emptyHint")} />
          ) : (
            <CategoryBreakdown summary={summary} />
          )}
        </WidgetCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <WidgetCard title={t("budgets.title")} icon={PiggyBank} index={7} className="xl:col-span-5" action={<OpenLink href="/finance/budgets" />}>
          <div className="flex flex-col gap-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">
                  {t("budgets.monthly")}: {formatMoney(overall.limit, locale)}
                </span>
                <span className={cn("font-medium tabular-nums", overall.level !== "ok" && LEVEL_STYLE[overall.level].text)}>
                  {t("finance.budgetUsed", { percent: overall.percent })}
                </span>
              </div>
              <Progress
                value={Math.min(100, overall.percent)}
                aria-label={t("finance.budgetUsed", { percent: overall.percent })}
                className={cn("h-2", LEVEL_STYLE[overall.level].bar)}
              />
            </div>
            {budgets.categories.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("budgets.emptyHint")}</p>
            ) : (
              budgets.categories.slice(0, 4).map((s) => <BudgetRow key={s.category} status={s} compact />)
            )}
          </div>
        </WidgetCard>

        <WidgetCard title={t("dashboard.recentTransactions")} icon={Receipt} index={8} className="xl:col-span-7" action={<OpenLink href="/finance/transactions" />}>
          {recent.length === 0 ? (
            <EmptyState
              size="md"
              icon={Receipt}
              title={t("finance.empty")}
              description={t("finance.emptyHint")}
              action={<Button onClick={() => openDialog({ type: "transaction" })}>{t("finance.addTransaction")}</Button>}
            />
          ) : (
            <ul className="-mx-2 flex flex-col">
              <AnimatePresence initial={false} mode="popLayout">
                {recent.map((tx) => (
                  <TransactionItem key={tx.id} tx={tx} editable />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </WidgetCard>
      </div>
    </div>
  )
}
