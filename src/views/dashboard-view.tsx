"use client"

import { AssistantWidget } from "@/components/dashboard/assistant-widget"
import { DailyProgressCard } from "@/components/dashboard/daily-progress-card"
import { FinanceOverviewWidget } from "@/components/dashboard/finance-overview-widget"
import { GreetingCard } from "@/components/dashboard/greeting-card"
import { ProductivityWidget } from "@/components/dashboard/productivity-widget"
import { QuickActions } from "@/components/dashboard/quick-actions"
import { RecentTransactionsWidget } from "@/components/dashboard/recent-transactions-widget"
import { TodayTasksWidget } from "@/components/dashboard/today-tasks-widget"
import { UpcomingEventsWidget } from "@/components/dashboard/upcoming-events-widget"
import { WidgetSkeleton } from "@/components/common/widget-skeleton"
import { useAppData } from "@/hooks/use-app-data"
import { useNow } from "@/hooks/use-now"
import {
  getDailyProgress,
  getMonthSummary,
  getProductivityStats,
  getTodayEvents,
  getTodayTasks,
  getUpcomingEvents,
} from "@/lib/selectors"

function DashboardSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-12 lg:gap-5" aria-busy="true">
      <WidgetSkeleton className="h-44 md:col-span-7 xl:col-span-8" rows={2} />
      <WidgetSkeleton className="h-44 md:col-span-5 xl:col-span-4" rows={2} />
      <WidgetSkeleton className="h-32 md:col-span-12" rows={1} />
      <WidgetSkeleton className="h-80 md:col-span-12 xl:col-span-7" rows={5} />
      <WidgetSkeleton className="h-80 md:col-span-12 xl:col-span-5" rows={4} />
    </div>
  )
}

export function DashboardView() {
  const data = useAppData()
  const now = useNow()
  if (!data || !now) return <DashboardSkeleton />

  const todayTasks = getTodayTasks(data.tasks, now)
  const todayEvents = getTodayEvents(data.events, now)
  const summary = getMonthSummary(data.transactions, now, data.profile.monthlyBudget)

  return (
    <div className="grid gap-4 md:grid-cols-12 lg:gap-5">
      <div className="min-w-0 md:col-span-7 xl:col-span-8 [&>*]:h-full">
        <GreetingCard
          name={data.profile.name}
          now={now}
          openTasks={todayTasks.filter((t) => !t.completed).length}
          todayEvents={todayEvents.length}
        />
      </div>
      <div className="min-w-0 md:col-span-5 xl:col-span-4 [&>*]:h-full">
        <DailyProgressCard progress={getDailyProgress(data.tasks, now)} />
      </div>
      <div className="min-w-0 md:col-span-12">
        <QuickActions />
      </div>
      <div className="min-w-0 md:col-span-12 xl:col-span-7 [&>*]:h-full">
        <TodayTasksWidget tasks={todayTasks} now={now} />
      </div>
      <div className="min-w-0 md:col-span-12 xl:col-span-5 [&>*]:h-full">
        <UpcomingEventsWidget events={getUpcomingEvents(data.events, now, 4)} now={now} />
      </div>
      <div className="min-w-0 md:col-span-12 xl:col-span-8 [&>*]:h-full">
        <FinanceOverviewWidget summary={summary} budget={data.profile.monthlyBudget} />
      </div>
      <div className="min-w-0 md:col-span-12 xl:col-span-4 [&>*]:h-full">
        <AssistantWidget />
      </div>
      <div className="min-w-0 md:col-span-7 [&>*]:h-full">
        <RecentTransactionsWidget transactions={data.transactions.slice(0, 5)} />
      </div>
      <div className="min-w-0 md:col-span-5 [&>*]:h-full">
        <ProductivityWidget stats={getProductivityStats(data, now)} />
      </div>
    </div>
  )
}
