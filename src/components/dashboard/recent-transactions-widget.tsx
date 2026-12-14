"use client"

import { ArrowRight, Plus, Receipt } from "lucide-react"
import Link from "next/link"
import { EmptyState } from "@/components/common/empty-state"
import { WidgetCard } from "@/components/common/widget-card"
import { TransactionItem } from "@/components/finance/transaction-item"
import { useDialogs } from "@/components/providers/dialogs-provider"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n/use-i18n"
import { AnimatePresence } from "framer-motion"
import type { Transaction } from "@/types"

export function RecentTransactionsWidget({ transactions }: { transactions: Transaction[] }) {
  const { t } = useI18n()
  const { openDialog } = useDialogs()

  return (
    <WidgetCard
      title={t("dashboard.recentTransactions")}
      icon={Receipt}
      index={7}
      action={
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => openDialog({ type: "transaction" })}
            aria-label={t("finance.addTransaction")}
          >
            <Plus aria-hidden />
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/finance">
              {t("dashboard.viewAll")}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      }
    >
      {transactions.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={t("finance.empty")}
          description={t("finance.emptyHint")}
          action={
            <Button size="sm" onClick={() => openDialog({ type: "transaction" })}>
              <Plus aria-hidden />
              {t("finance.addTransaction")}
            </Button>
          }
        />
      ) : (
        <ul className="-mx-2 flex flex-col">
          <AnimatePresence initial={false}>
            {transactions.map((tx) => (
              <TransactionItem key={tx.id} tx={tx} deletable />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </WidgetCard>
  )
}
