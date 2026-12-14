"use client"

import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CalendarPlus, ListPlus, Sparkles, type LucideIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useDialogs } from "@/components/providers/dialogs-provider"
import { WidgetCard } from "@/components/common/widget-card"
import { useI18n } from "@/i18n/use-i18n"
import type { TranslationKey } from "@/i18n"

export function QuickActions() {
  const { t } = useI18n()
  const { openDialog } = useDialogs()
  const router = useRouter()

  const actions: { label: TranslationKey; icon: LucideIcon; tint: string; onClick: () => void }[] = [
    { label: "quick.task", icon: ListPlus, tint: "var(--chart-1)", onClick: () => openDialog({ type: "task" }) },
    { label: "quick.expense", icon: ArrowUpRight, tint: "var(--chart-5)", onClick: () => openDialog({ type: "transaction", transactionType: "expense" }) },
    { label: "quick.income", icon: ArrowDownLeft, tint: "var(--chart-3)", onClick: () => openDialog({ type: "transaction", transactionType: "income" }) },
    { label: "transfer.action", icon: ArrowLeftRight, tint: "var(--chart-1)", onClick: () => openDialog({ type: "transfer" }) },
    { label: "quick.event", icon: CalendarPlus, tint: "var(--chart-4)", onClick: () => openDialog({ type: "event" }) },
    { label: "quick.assistant", icon: Sparkles, tint: "var(--chart-2)", onClick: () => router.push("/assistant") },
  ]

  return (
    <WidgetCard title={t("dashboard.quickActions")} index={2}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={action.onClick}
            className={`group flex items-center gap-2.5 rounded-xl border bg-background/40 p-2.5 text-left text-sm font-medium transition-all outline-none hover:-translate-y-0.5 hover:bg-muted/60 hover:shadow-card focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-0 sm:flex-col sm:items-start sm:gap-3 sm:p-3`}
          >
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105"
              style={{ backgroundColor: `color-mix(in oklch, ${action.tint} 15%, transparent)`, color: action.tint }}
            >
              <action.icon className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 leading-tight">{t(action.label)}</span>
          </button>
        ))}
      </div>
    </WidgetCard>
  )
}
