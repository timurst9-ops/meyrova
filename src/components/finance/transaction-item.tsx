"use client"

import { motion } from "framer-motion"
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { editTransactionRequest, useDialogs } from "@/components/providers/dialogs-context"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAppData } from "@/hooks/use-app-data"
import { useI18n } from "@/i18n/use-i18n"
import { deleteTransaction } from "@/lib/app-store"
import { TRANSACTION_CATEGORY_STYLE } from "@/lib/categories"
import { formatMoney, formatRelativeDay, formatTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Transaction } from "@/types"

interface TransactionItemProps {
  tx: Transaction
  /** Show edit/delete actions and open the editor on click */
  editable?: boolean
  /** Hide the date (lists grouped by day) */
  timeOnly?: boolean
}

export function TransactionItem({ tx, editable, timeOnly }: TransactionItemProps) {
  const { t, locale } = useI18n()
  const { openDialog } = useDialogs()
  const data = useAppData()
  const style = TRANSACTION_CATEGORY_STYLE[tx.category]
  const date = new Date(tx.date)
  const from = data?.accounts.find((a) => a.id === tx.accountId)
  const to = tx.toAccountId ? data?.accounts.find((a) => a.id === tx.toAccountId) : undefined
  const transfer = tx.type === "transfer"
  const income = tx.type === "income"
  const currency = from?.currency ?? "UZS"

  const when = timeOnly
    ? formatTime(date, locale)
    : `${formatRelativeDay(date, locale, { today: t("common.today"), tomorrow: t("calendar.tomorrow") })}, ${formatTime(date, locale)}`
  const meta = transfer
    ? `${from?.name ?? "—"} → ${to?.name ?? "—"}`
    : [t(`finance.category.${tx.category}`), from?.name].filter(Boolean).join(" · ")

  function remove() {
    const undo = deleteTransaction(tx.id)
    toast(t("finance.deleted"), { description: tx.title, action: { label: t("tasks.undo"), onClick: undo } })
  }
  const edit = () => openDialog(editTransactionRequest(tx))

  const body = (
    <>
      <span
        className="flex size-9 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: `color-mix(in oklch, ${style.color} 14%, transparent)`, color: style.color }}
      >
        <style.icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{tx.title}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {meta} · {when}
        </span>
      </span>
      <span
        className={cn(
          "shrink-0 text-sm font-semibold tabular-nums",
          income ? "text-success" : transfer ? "text-muted-foreground" : "text-foreground",
        )}
      >
        {transfer
          ? formatMoney(tx.amount, locale, { currency })
          : formatMoney(income ? tx.amount : -tx.amount, locale, { signed: true, currency })}
      </span>
    </>
  )

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      className="group flex items-center gap-1 rounded-xl transition-colors hover:bg-muted/40"
    >
      {editable ? (
        <button
          type="button"
          onClick={edit}
          aria-label={`${t("txPage.edit")}: ${tx.title}`}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          {body}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3 px-2 py-2">{body}</div>
      )}
      {editable && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`${t("txPage.actions")}: ${tx.title}`} className="mr-1 shrink-0">
              <MoreHorizontal aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onSelect={edit}>
              <Pencil aria-hidden />
              {t("txPage.edit")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={remove}>
              <Trash2 aria-hidden />
              {t("finance.delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </motion.li>
  )
}
