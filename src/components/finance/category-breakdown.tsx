"use client"

import { motion } from "framer-motion"
import { Cell, Pie, PieChart } from "recharts"
import { useI18n } from "@/i18n/use-i18n"
import { BREAKDOWN_COLORS } from "@/lib/categories"
import { formatCompact, formatMoney } from "@/lib/format"
import type { MonthSummary } from "@/lib/finance"

export function CategoryBreakdown({ summary }: { summary: Pick<MonthSummary, "byCategory" | "expenses"> }) {
  const { t, locale } = useI18n()
  const top = summary.byCategory.slice(0, 5)
  const rest = summary.byCategory.slice(5).reduce((acc, c) => acc + c.amount, 0)
  const rows = [
    ...top.map((c) => ({ key: c.category, label: t(`finance.category.${c.category}`), amount: c.amount })),
    ...(rest > 0 ? [{ key: "rest", label: t("finance.category.other_expense"), amount: rest }] : []),
  ]
  const total = summary.expenses || 1

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative size-36 shrink-0">
        <PieChart width={144} height={144}>
          <Pie
            data={rows}
            dataKey="amount"
            nameKey="label"
            innerRadius={50}
            outerRadius={70}
            paddingAngle={2}
            stroke="none"
            isAnimationActive
          >
            {rows.map((row, i) => (
              <Cell key={row.key} fill={BREAKDOWN_COLORS[i % BREAKDOWN_COLORS.length]} />
            ))}
          </Pie>
        </PieChart>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] text-muted-foreground">{t("finance.expenses")}</span>
          <span className="text-sm font-semibold tabular-nums">{formatCompact(summary.expenses, locale)}</span>
        </div>
      </div>
      <ul className="flex w-full min-w-0 flex-col gap-2.5">
        {rows.map((row, i) => {
          const pct = Math.round((row.amount / total) * 100)
          return (
            <li key={row.key} className="min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: BREAKDOWN_COLORS[i % BREAKDOWN_COLORS.length] }} aria-hidden />
                  <span className="truncate" title={row.label}>{row.label}</span>
                </span>
                <span className="shrink-0 text-muted-foreground tabular-nums" title={formatMoney(row.amount, locale)}>
                  {formatCompact(row.amount, locale)} · {pct}%
                </span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: BREAKDOWN_COLORS[i % BREAKDOWN_COLORS.length] }}
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.6, delay: i * 0.05 }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
