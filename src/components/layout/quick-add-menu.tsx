"use client"

import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CalendarPlus, ListPlus, Plus } from "lucide-react"
import { useDialogs } from "@/components/providers/dialogs-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useI18n } from "@/i18n/use-i18n"

export function QuickAddMenu() {
  const { t } = useI18n()
  const { openDialog } = useDialogs()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="lg" className="gap-1.5 px-3" aria-label={t("topbar.create")}>
          <Plus aria-hidden />
          <span className="hidden sm:inline">{t("topbar.create")}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => openDialog({ type: "task" })}>
          <ListPlus aria-hidden />
          {t("quick.task")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openDialog({ type: "event" })}>
          <CalendarPlus aria-hidden />
          {t("quick.event")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openDialog({ type: "transaction", transactionType: "expense" })}>
          <ArrowUpRight aria-hidden />
          {t("quick.expense")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openDialog({ type: "transaction", transactionType: "income" })}>
          <ArrowDownLeft aria-hidden />
          {t("quick.income")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openDialog({ type: "transfer" })}>
          <ArrowLeftRight aria-hidden />
          {t("transfer.action")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
