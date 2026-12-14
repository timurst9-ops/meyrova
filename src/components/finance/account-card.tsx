"use client"

import { MoreHorizontal, Pencil, Plus, ArrowLeftRight, Trash2 } from "lucide-react"
import { useDialogs } from "@/components/providers/dialogs-context"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useI18n } from "@/i18n/use-i18n"
import { ACCOUNT_TYPE_STYLE } from "@/lib/categories"
import type { AccountSummary } from "@/lib/finance"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Premium account tile. `compact` is used in the overview strip. */
export function AccountCard({ summary, compact }: { summary: AccountSummary; compact?: boolean }) {
  const { t, locale } = useI18n()
  const { openDialog } = useDialogs()
  const { account, balance, balanceUZS } = summary
  const style = ACCOUNT_TYPE_STYLE[account.type]

  return (
    <div
      className={cn(
        "relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card p-4 shadow-card",
        compact ? "min-w-[14rem] gap-3" : "gap-4",
      )}
    >
      <div
        className="pointer-events-none absolute -top-10 -right-10 size-32 rounded-full opacity-60 blur-2xl"
        style={{ backgroundColor: `color-mix(in oklch, ${style.color} 22%, transparent)` }}
        aria-hidden
      />
      <div className="relative flex items-start gap-3">
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `color-mix(in oklch, ${style.color} 16%, transparent)`, color: style.color }}
        >
          <style.icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{account.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {[t(`accounts.type.${account.type}`), account.institution].filter(Boolean).join(" · ")}
          </p>
        </div>
        {!compact && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`${t("accounts.actions")}: ${account.name}`} className="-mt-1 -mr-1">
                <MoreHorizontal aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onSelect={() => openDialog({ type: "transaction", transactionType: "expense", accountId: account.id })}>
                <Plus aria-hidden />
                {t("finance.addTransaction")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => openDialog({ type: "transfer", fromAccountId: account.id })}>
                <ArrowLeftRight aria-hidden />
                {t("transfer.action")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => openDialog({ type: "account", account })}>
                <Pencil aria-hidden />
                {t("txPage.edit")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => openDialog({ type: "accountDelete", account })}>
                <Trash2 aria-hidden />
                {t("accounts.delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <div className="relative mt-auto">
        <p className={cn("truncate font-semibold tracking-tight tabular-nums", compact ? "text-lg" : "text-2xl", balance < 0 && "text-destructive")}>
          {formatMoney(balance, locale, { currency: account.currency })}
        </p>
        {account.currency !== "UZS" && (
          <p className="truncate text-xs text-muted-foreground tabular-nums">≈ {formatMoney(balanceUZS, locale)}</p>
        )}
        {!compact && (
          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{t("accounts.operations", { count: summary.transactionCount })}</span>
            <span className="tabular-nums">{t("accounts.share", { percent: summary.share })}</span>
          </div>
        )}
      </div>
    </div>
  )
}
