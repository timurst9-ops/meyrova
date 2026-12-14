"use client"

import { motion } from "framer-motion"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n/use-i18n"
import { deleteTransaction } from "@/lib/app-store"
import { TRANSACTION_CATEGORY_STYLE } from "@/lib/categories"
import { formatMoney, formatRelativeDay, formatTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Transaction } from "@/types"

export function TransactionItem({ tx, deletable }: { tx: Transaction; deletable?: boolean }) {
  const { t, locale } = useI18n()
  const style = TRANSACTION_CATEGORY_STYLE[tx.category]
  const date = new Date(tx.date)
  const income = tx.type === "income"

  function remove() {
    const undo = deleteTransaction(tx.id)
    toast(t("finance.deleted"), { description: tx.title, action: { label: t("tasks.undo"), onClick: undo } })
  }

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted/40"
    >
      <span
        className="flex size-9 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: `color-mix(in oklch, ${style.color} 14%, transparent)`, color: style.color }}
      >
        <style.icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{tx.title}</p>
        <p className="truncate text-xs text-muted-foreground">
          {t(`finance.category.${tx.category}`)} ·{" "}
          {formatRelativeDay(date, locale, { today: t("common.today"), tomorrow: t("calendar.tomorrow") })}, {formatTime(date, locale)}
        </p>
      </div>
      <p className={cn("shrink-0 text-sm font-semibold tabular-nums", income ? "text-success" : "text-foreground")}>
        {formatMoney(income ? tx.amount : -tx.amount, locale, { signed: true })}
      </p>
      {deletable && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={remove}
          aria-label={`${t("finance.delete")}: ${tx.title}`}
          className="opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
        >
          <Trash2 aria-hidden />
        </Button>
      )}
    </motion.li>
  )
}
