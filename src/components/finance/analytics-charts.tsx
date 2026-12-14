"use client"

import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts"
import { ChartBox } from "@/components/common/chart-box"
import { useI18n } from "@/i18n/use-i18n"
import type { PeriodAnalytics } from "@/lib/finance"
import { capitalize, formatCompact, formatDate, formatMoney } from "@/lib/format"
import type { Locale } from "@/types"

const axisTick = { fill: "var(--muted-foreground)", fontSize: 11 }

function bucketLabel(start: Date, unit: PeriodAnalytics["unit"], locale: Locale, period: PeriodAnalytics["period"]) {
  if (unit === "month") return capitalize(formatDate(start, "LLL", locale))
  if (period === "week") return capitalize(formatDate(start, "EEEEEE", locale))
  return formatDate(start, "d.MM", locale)
}

function bucketTitle(start: Date, unit: PeriodAnalytics["unit"], locale: Locale) {
  if (unit === "month") return capitalize(formatDate(start, "LLLL yyyy", locale))
  if (unit === "week") return `${formatDate(start, "d MMM", locale)} +7`
  return capitalize(formatDate(start, "EEEE, d MMMM", locale))
}

function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: string; color: string }[] }) {
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-elevated">
      <p className="text-muted-foreground">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="mt-1 flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ backgroundColor: r.color }} aria-hidden />
          <span className="text-muted-foreground">{r.label}:</span>
          <span className="font-semibold tabular-nums">{r.value}</span>
        </p>
      ))}
    </div>
  )
}

const yWidth = (locale: Locale) => (locale === "en" ? 44 : 64)

/** Income vs expenses per day / week / month. Transfers are not included. */
export function CashflowChart({ analytics, height = 260 }: { analytics: PeriodAnalytics; height?: number }) {
  const { t, locale } = useI18n()
  const rows = analytics.cashflow.map((b) => ({
    ...b,
    label: bucketLabel(b.start, analytics.unit, locale, analytics.period),
  }))
  return (
    <ChartBox height={height} className="select-none">
      {({ width, height: h }) => (
        <BarChart width={width} height={h} data={rows} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} accessibilityLayer aria-label={t("analytics.cashflow")}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} interval="preserveStartEnd" minTickGap={8} />
          <YAxis width={yWidth(locale)} tickLine={false} axisLine={false} tick={axisTick} tickFormatter={(v: number) => formatCompact(v, locale)} />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.4 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const p = payload[0].payload as (typeof rows)[number]
              return (
                <TooltipBox
                  title={bucketTitle(p.start, analytics.unit, locale)}
                  rows={[
                    { label: t("finance.income"), value: formatMoney(p.income, locale), color: "var(--chart-3)" },
                    { label: t("finance.expenses"), value: formatMoney(p.expenses, locale), color: "var(--primary)" },
                  ]}
                />
              )
            }}
          />
          <Legend
            verticalAlign="top"
            align="right"
            height={28}
            iconType="circle"
            iconSize={8}
            formatter={(value: string) => <span className="text-xs text-muted-foreground">{value}</span>}
          />
          <Bar dataKey="income" name={t("finance.income")} fill="var(--chart-3)" radius={[4, 4, 0, 0]} maxBarSize={22} />
          <Bar dataKey="expenses" name={t("finance.expenses")} fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={22} />
        </BarChart>
      )}
    </ChartBox>
  )
}

/** Cumulative spending this period vs the previous one. */
export function TrendChart({ analytics, height = 240 }: { analytics: PeriodAnalytics; height?: number }) {
  const { t, locale } = useI18n()
  const rows = analytics.trend.map((p) => ({ ...p, label: bucketLabel(p.start, analytics.unit, locale, analytics.period) }))
  return (
    <ChartBox height={height} className="select-none">
      {({ width, height: h }) => (
        <LineChart width={width} height={h} data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer aria-label={t("analytics.trend")}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} interval="preserveStartEnd" minTickGap={12} />
          <YAxis width={yWidth(locale)} tickLine={false} axisLine={false} tick={axisTick} tickFormatter={(v: number) => formatCompact(v, locale)} />
          <Tooltip
            cursor={{ stroke: "var(--border)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const p = payload[0].payload as (typeof rows)[number]
              return (
                <TooltipBox
                  title={p.label}
                  rows={[
                    ...(p.current !== null ? [{ label: t("analytics.trendCurrent"), value: formatMoney(p.current, locale), color: "var(--primary)" }] : []),
                    { label: t("analytics.trendPrevious"), value: formatMoney(p.previous, locale), color: "var(--muted-foreground)" },
                  ]}
                />
              )
            }}
          />
          <Legend
            verticalAlign="top"
            align="right"
            height={28}
            iconType="plainline"
            formatter={(value: string) => <span className="text-xs text-muted-foreground">{value}</span>}
          />
          <Line type="monotone" dataKey="previous" name={t("analytics.trendPrevious")} stroke="var(--muted-foreground)" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
          <Line type="monotone" dataKey="current" name={t("analytics.trendCurrent")} stroke="var(--primary)" strokeWidth={2.25} dot={false} connectNulls={false} activeDot={{ r: 4, strokeWidth: 0 }} />
        </LineChart>
      )}
    </ChartBox>
  )
}
