"use client"

import { motion } from "framer-motion"
import { CreditCard, Info, Plus } from "lucide-react"
import { EmptyState } from "@/components/common/empty-state"
import { WidgetCard } from "@/components/common/widget-card"
import { WidgetSkeleton } from "@/components/common/widget-skeleton"
import { AccountCard } from "@/components/finance/account-card"
import { FinanceHeader } from "@/components/finance/finance-header"
import { useDialogs } from "@/components/providers/dialogs-context"
import { Button } from "@/components/ui/button"
import { useAppData } from "@/hooks/use-app-data"
import { useI18n } from "@/i18n/use-i18n"
import { BREAKDOWN_COLORS as SHARE_COLORS } from "@/lib/categories"
import { DEMO_RATES_TO_UZS, getAccountSummaries } from "@/lib/finance"
import { formatMoney, formatNumber } from "@/lib/format"

export function FinanceAccountsView() {
  const { t, locale } = useI18n()
  const { openDialog } = useDialogs()
  const data = useAppData()

  const header = (
    <FinanceHeader
      title={t("accounts.title")}
      description={t("accounts.subtitle")}
      actions={
        <Button size="lg" onClick={() => openDialog({ type: "account" })}>
          <Plus aria-hidden />
          {t("accounts.add")}
        </Button>
      }
    />
  )

  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => <WidgetSkeleton key={i} rows={2} />)}
        </div>
      </div>
    )
  }

  const { accounts, totalUZS } = getAccountSummaries(data)

  return (
    <div className="flex flex-col gap-6">
      {header}

      <WidgetCard index={0} className="bg-glow">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{t("accounts.total")}</p>
            <p className="mt-1 truncate text-3xl font-semibold tracking-tight tabular-nums">{formatMoney(totalUZS, locale)}</p>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden />
              <span>
                {t("accounts.fictional")}{" "}
                {t("accounts.rateNote", { usd: formatNumber(DEMO_RATES_TO_UZS.USD, locale), eur: formatNumber(DEMO_RATES_TO_UZS.EUR, locale) })}
              </span>
            </p>
          </div>
          {accounts.length > 0 && (
            <div className="w-full lg:max-w-md">
              <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={t("analytics.balances")}>
                {accounts.map((a, i) => (
                  <motion.div
                    key={a.account.id}
                    initial={{ width: 0 }}
                    animate={{ width: `${a.share}%` }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                    style={{ backgroundColor: SHARE_COLORS[i % SHARE_COLORS.length] }}
                    className="h-full border-r border-card last:border-r-0"
                  />
                ))}
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                {accounts.map((a, i) => (
                  <li key={a.account.id} className="flex min-w-0 items-center gap-1.5">
                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: SHARE_COLORS[i % SHARE_COLORS.length] }} aria-hidden />
                    <span className="truncate text-muted-foreground">{a.account.name}</span>
                    <span className="ml-auto font-medium tabular-nums">{a.share}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </WidgetCard>

      {accounts.length === 0 ? (
        <EmptyState
          size="md"
          icon={CreditCard}
          title={t("accounts.empty")}
          description={t("accounts.emptyHint")}
          action={<Button onClick={() => openDialog({ type: "account" })}>{t("accounts.add")}</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {accounts.map((a, i) => (
            <motion.div key={a.account.id} className="min-w-0" layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <AccountCard summary={a} />
            </motion.div>
          ))}
          <button
            type="button"
            onClick={() => openDialog({ type: "account" })}
            className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed text-sm text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <Plus className="size-5" aria-hidden />
            {t("accounts.add")}
          </button>
        </div>
      )}
    </div>
  )
}
