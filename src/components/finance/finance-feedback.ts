"use client"

import { toast } from "sonner"
import type { TFunction } from "@/i18n"
import { pushNotification } from "@/lib/app-store"
import type { BudgetStatus, FinanceErrorCode } from "@/lib/finance"
import { formatMoney } from "@/lib/format"
import type { Locale } from "@/types"

export function financeErrorMessage(code: FinanceErrorCode, t: TFunction, params: { available?: string } = {}): string {
  return t(`financeErrors.${code}`, { available: params.available ?? "" })
}

/** Toasts and records a notification for budgets that just hit 80% / 100%. */
export function announceBudgetAlerts(alerts: BudgetStatus[], t: TFunction, locale: Locale) {
  for (const alert of alerts) {
    const name = alert.category ? t(`finance.category.${alert.category}`) : t("budgets.overall")
    const title = alert.level === "exceeded" ? t("budgets.alertExceeded") : t("budgets.alertWarning")
    const body = t("budgets.alertBody", {
      name,
      percent: alert.percent,
      spent: formatMoney(alert.spent, locale),
      limit: formatMoney(alert.limit, locale),
    })
    if (alert.level === "exceeded") toast.error(title, { description: body })
    else toast.warning(title, { description: body })
    pushNotification({ kind: "finance", title, body, href: "/finance/budgets" })
  }
}
