"use client"

import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from "lucide-react"
import type { ReactNode } from "react"
import { PageHeader } from "@/components/common/page-header"
import { useDialogs } from "@/components/providers/dialogs-context"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n/use-i18n"
import { FinanceNav } from "./finance-nav"

/** Shared header for every Finance page: title, quick actions and section tabs. */
export function FinanceHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  const { t } = useI18n()
  const { openDialog } = useDialogs()
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={title}
        description={description}
        actions={
          actions ?? (
            <>
              <Button size="lg" variant="outline" onClick={() => openDialog({ type: "transfer" })}>
                <ArrowLeftRight aria-hidden />
                {t("transfer.action")}
              </Button>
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
        }
      />
      <FinanceNav />
    </div>
  )
}
