"use client"

import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts"
import { ChartBox } from "@/components/common/chart-box"
import { useI18n } from "@/i18n/use-i18n"
import { fromDateKey } from "@/lib/dates"
import { formatCompact, formatDate, formatMoney } from "@/lib/format"
import type { MonthSummary } from "@/lib/selectors"

export function SpendingChart({ daily, height = 180 }: { daily: MonthSummary["daily"]; height?: number }) {
  const { locale, t } = useI18n()
  return (
    <ChartBox className="select-none" height={height}>
      {({ width, height: h }) => (
        <AreaChart
          width={width}
          height={h}
          data={daily}
          margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
          accessibilityLayer
          aria-label={t("finance.dailySpending")}
        >
          <defs>
            <linearGradient id="spend-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            interval="preserveStartEnd"
            minTickGap={16}
          />
          <YAxis
            width={locale === "en" ? 44 : 64}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            tickFormatter={(v: number) => formatCompact(v, locale)}
          />
          <Tooltip
            cursor={{ stroke: "var(--border)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const point = payload[0].payload as MonthSummary["daily"][number]
              return (
                <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-elevated">
                  <p className="text-muted-foreground">{formatDate(fromDateKey(point.day), "d MMMM", locale)}</p>
                  <p className="mt-0.5 font-semibold tabular-nums">{formatMoney(point.amount, locale)}</p>
                </div>
              )
            }}
          />
          <Area
            type="monotone"
            dataKey="amount"
            stroke="var(--primary)"
            strokeWidth={2}
            fill="url(#spend-fill)"
            activeDot={{ r: 4, strokeWidth: 0, fill: "var(--primary)" }}
          />
        </AreaChart>
      )}
    </ChartBox>
  )
}
