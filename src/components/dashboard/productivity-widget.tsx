"use client"

import { Activity, CircleCheck, Flame, Gauge, Timer, type LucideIcon } from "lucide-react"
import { Bar, BarChart, Cell, Tooltip, XAxis } from "recharts"
import { ChartBox } from "@/components/common/chart-box"
import { WidgetCard } from "@/components/common/widget-card"
import { useI18n } from "@/i18n/use-i18n"
import { formatDate } from "@/lib/format"
import type { ProductivityStats } from "@/lib/selectors"

function Stat({ icon: Icon, label, value, tint }: { icon: LucideIcon; label: string; value: string; tint: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-xl border bg-background/40 p-2.5">
      <span
        className="flex size-8 shrink-0 items-center justify-center rounded-lg"
        style={{ backgroundColor: `color-mix(in oklch, ${tint} 14%, transparent)`, color: tint }}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[11px] text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-semibold tabular-nums">{value}</p>
      </div>
    </div>
  )
}

export function ProductivityWidget({ stats }: { stats: ProductivityStats }) {
  const { t, locale } = useI18n()
  const h = Math.floor(stats.focusMinutesToday / 60)
  const m = stats.focusMinutesToday % 60
  const chartData = stats.last7.map((d, i) => ({
    ...d,
    label: formatDate(d.date, "EEEEEE", locale),
    isToday: i === stats.last7.length - 1,
  }))

  return (
    <WidgetCard title={t("dashboard.productivity")} icon={Activity} index={8}>
      <div className="grid grid-cols-2 gap-2">
        <Stat icon={CircleCheck} label={t("productivity.completedWeek")} value={String(stats.completedThisWeek)} tint="var(--chart-1)" />
        <Stat icon={Gauge} label={t("productivity.completionRate")} value={`${stats.completionRate}%`} tint="var(--chart-3)" />
        <Stat icon={Timer} label={t("productivity.focusToday")} value={t("productivity.hours", { h, m })} tint="var(--chart-2)" />
        <Stat icon={Flame} label={t("productivity.streak")} value={t("productivity.days", { count: stats.streak })} tint="var(--chart-4)" />
      </div>
      <p className="mt-4 mb-2 text-xs text-muted-foreground">{t("productivity.last7")}</p>
      <ChartBox className="h-28">
        {({ width, height }) => (
          <BarChart width={width} height={height} data={chartData} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} accessibilityLayer>
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", radius: 6 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const p = payload[0].payload as (typeof chartData)[number]
                return (
                  <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-elevated">
                    <p className="text-muted-foreground">{formatDate(p.date, "EEEE, d MMM", locale)}</p>
                    <p className="mt-0.5 font-semibold tabular-nums">{p.count}</p>
                  </div>
                )
              }}
            />
            <Bar dataKey="count" radius={[6, 6, 6, 6]} maxBarSize={28}>
              {chartData.map((d) => (
                <Cell key={d.day} fill={d.isToday ? "var(--primary)" : "color-mix(in oklch, var(--primary) 35%, transparent)"} />
              ))}
            </Bar>
          </BarChart>
        )}
      </ChartBox>
    </WidgetCard>
  )
}
