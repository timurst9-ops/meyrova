"use client"

import { isSameYear, isToday, isYesterday } from "date-fns"
import { AnimatePresence } from "framer-motion"
import { Receipt, Search, SearchX, X } from "lucide-react"
import { useState } from "react"
import { EmptyState } from "@/components/common/empty-state"
import { WidgetCard } from "@/components/common/widget-card"
import { WidgetSkeleton } from "@/components/common/widget-skeleton"
import { FinanceHeader } from "@/components/finance/finance-header"
import { TransactionItem } from "@/components/finance/transaction-item"
import { useDialogs } from "@/components/providers/dialogs-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAppData } from "@/hooks/use-app-data"
import { useNow } from "@/hooks/use-now"
import { useI18n } from "@/i18n/use-i18n"
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/categories"
import { fromDateKey, toDateKey } from "@/lib/dates"
import { EMPTY_FILTERS, filterTransactions, hasActiveFilters, sumTransactions, type TransactionFilters } from "@/lib/finance"
import { capitalize, formatDate, formatMoney, formatRelativeDay } from "@/lib/format"
import type { Transaction } from "@/types"

const PAGE = 40

export function FinanceTransactionsView() {
  const { t, locale } = useI18n()
  const { openDialog } = useDialogs()
  const data = useAppData()
  const now = useNow()
  const [filters, setFilters] = useState<TransactionFilters>(EMPTY_FILTERS)
  const [limit, setLimit] = useState(PAGE)

  const set = <K extends keyof TransactionFilters>(key: K, value: TransactionFilters[K]) => {
    setFilters((f) => ({ ...f, [key]: value }))
    setLimit(PAGE)
  }

  const header = <FinanceHeader title={t("txPage.title")} description={t("txPage.subtitle")} />
  if (!data || !now) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <WidgetSkeleton rows={8} />
      </div>
    )
  }

  const dayLabel = (d: Date) =>
    isToday(d) || isYesterday(d)
      ? formatRelativeDay(d, locale, { today: t("common.today"), tomorrow: t("calendar.tomorrow"), yesterday: t("calendar.yesterday") })
      : capitalize(formatDate(d, isSameYear(d, now) ? "EEEE, d MMMM" : "d MMMM yyyy", locale))

  const filtered = filterTransactions(data.transactions, filters)
  const totals = sumTransactions(filtered, data.accounts)
  const visible = filtered.slice(0, limit)
  const groups = groupByDay(visible)
  const active = hasActiveFilters(filters)
  const categories =
    filters.type === "income" ? INCOME_CATEGORIES : filters.type === "expense" ? EXPENSE_CATEGORIES : [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]

  return (
    <div className="flex flex-col gap-6">
      {header}

      <WidgetCard index={0} contentClassName="gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={filters.query}
            onChange={(e) => set("query", e.target.value)}
            placeholder={t("txPage.search")}
            aria-label={t("txPage.search")}
            className="h-10 rounded-lg pl-9"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-[repeat(3,minmax(0,1fr))_9.5rem_9.5rem_auto]">
          <Select
            value={filters.type}
            onValueChange={(v) => {
              setFilters((f) => ({ ...f, type: v as TransactionFilters["type"], category: "all" }))
              setLimit(PAGE)
            }}
          >
            <SelectTrigger className="h-9 w-full rounded-lg" aria-label={t("finance.type")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("txPage.allTypes")}</SelectItem>
              <SelectItem value="expense">{t("finance.expenses")}</SelectItem>
              <SelectItem value="income">{t("finance.income")}</SelectItem>
              <SelectItem value="transfer">{t("txPage.typeTransfer")}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filters.category} onValueChange={(v) => set("category", v as TransactionFilters["category"])} disabled={filters.type === "transfer"}>
            <SelectTrigger className="h-9 w-full rounded-lg" aria-label={t("finance.fieldCategory")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("txPage.allCategories")}</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {t(`finance.category.${c}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.accountId} onValueChange={(v) => set("accountId", v)}>
            <SelectTrigger className="col-span-2 h-9 w-full rounded-lg md:col-span-1" aria-label={t("txPage.fieldAccount")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("txPage.allAccounts")}</SelectItem>
              {data.accounts.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="grid gap-1">
            <Label htmlFor="tx-from" className="sr-only">
              {t("txPage.from")}
            </Label>
            <Input id="tx-from" type="date" value={filters.from} max={filters.to || toDateKey(now)} onChange={(e) => set("from", e.target.value)} className="h-9 rounded-lg" title={t("txPage.from")} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="tx-to" className="sr-only">
              {t("txPage.to")}
            </Label>
            <Input id="tx-to" type="date" value={filters.to} min={filters.from || undefined} max={toDateKey(now)} onChange={(e) => set("to", e.target.value)} className="h-9 rounded-lg" title={t("txPage.to")} />
          </div>
          <Button variant="ghost" className="col-span-2 h-9 md:col-span-1" disabled={!active} onClick={() => { setFilters(EMPTY_FILTERS); setLimit(PAGE) }}>
            <X aria-hidden />
            {t("txPage.reset")}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-live="polite">
          <span>{t("txPage.found", { count: filtered.length })}</span>
          <span>
            {t("finance.income")}: <span className="font-medium text-success tabular-nums">{formatMoney(totals.income, locale)}</span>
          </span>
          <span>
            {t("finance.expenses")}: <span className="font-medium text-foreground tabular-nums">{formatMoney(totals.expenses, locale)}</span>
          </span>
        </div>
      </WidgetCard>

      <WidgetCard index={1}>
        {filtered.length === 0 ? (
          active ? (
            <EmptyState
              size="md"
              icon={SearchX}
              title={t("txPage.emptyFiltered")}
              description={t("txPage.emptyFilteredHint")}
              action={<Button variant="outline" onClick={() => setFilters(EMPTY_FILTERS)}>{t("txPage.reset")}</Button>}
            />
          ) : (
            <EmptyState
              size="md"
              icon={Receipt}
              title={t("finance.empty")}
              description={t("finance.emptyHint")}
              action={<Button onClick={() => openDialog({ type: "transaction" })}>{t("finance.addTransaction")}</Button>}
            />
          )
        ) : (
          <div className="flex flex-col gap-4">
            {groups.map(([day, items]) => (
              <section key={day} aria-label={day}>
                <h3 className="mb-1 px-0.5 text-xs font-medium text-muted-foreground">
                  {dayLabel(fromDateKey(day))}
                </h3>
                <ul className="-mx-2 flex flex-col">
                  <AnimatePresence initial={false} mode="popLayout">
                    {items.map((tx) => (
                      <TransactionItem key={tx.id} tx={tx} editable timeOnly />
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            ))}
            {filtered.length > limit && (
              <Button variant="outline" className="self-center" onClick={() => setLimit((l) => l + PAGE)}>
                {t("txPage.showMore")}
              </Button>
            )}
          </div>
        )}
      </WidgetCard>
    </div>
  )
}

function groupByDay(list: Transaction[]): [string, Transaction[]][] {
  const map = new Map<string, Transaction[]>()
  for (const tx of list) {
    const key = toDateKey(new Date(tx.date))
    const bucket = map.get(key)
    if (bucket) bucket.push(tx)
    else map.set(key, [tx])
  }
  return [...map.entries()]
}
