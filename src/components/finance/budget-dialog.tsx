"use client"

import { useState, type FormEvent } from "react"
import { toast } from "sonner"
import { FormField, controlClass } from "@/components/common/form-field"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAppData } from "@/hooks/use-app-data"
import { useI18n } from "@/i18n/use-i18n"
import { setCategoryBudget, setMonthlyBudget } from "@/lib/app-store"
import { EXPENSE_CATEGORIES, TRANSACTION_CATEGORY_STYLE } from "@/lib/categories"
import { validateAmount } from "@/lib/finance"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ExpenseCategory } from "@/types"
import { AmountInput } from "./amount-input"
import { financeErrorMessage } from "./finance-feedback"

interface BudgetDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Edit mode when provided */
  category?: ExpenseCategory
}

export function BudgetDialog({ open, onOpenChange, category: editCategory }: BudgetDialogProps) {
  const { t, locale } = useI18n()
  const data = useAppData()
  const budgets = data?.budgets ?? []
  const existing = editCategory ? budgets.find((b) => b.category === editCategory) : undefined
  const editing = !!existing
  const free = EXPENSE_CATEGORIES.filter((c) => c === editCategory || !budgets.some((b) => b.category === c)) as ExpenseCategory[]

  const [category, setCategory] = useState<ExpenseCategory | null>(editCategory ?? null)
  const [limit, setLimit] = useState(existing?.limit ?? 0)
  const [error, setError] = useState<string>()
  const value = category ?? free[0]

  function submit(event: FormEvent) {
    event.preventDefault()
    const code = validateAmount(limit)
    if (code) return setError(financeErrorMessage(code, t))
    if (!value) return
    setCategoryBudget(value, limit)
    toast.success(t("budgets.saved"), { description: `${t(`finance.category.${value}`)} · ${formatMoney(limit, locale)}` })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-5" noValidate>
          <DialogHeader>
            <DialogTitle>{editing ? t("budgets.editLimit") : t("budgets.newLimit")}</DialogTitle>
            <DialogDescription>{t("budgets.limitDescription")}</DialogDescription>
          </DialogHeader>
          {free.length === 0 ? (
            <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">{t("budgets.allSet")}</p>
          ) : (
            <>
              <FormField id="bud-category" label={t("budgets.fieldCategory")}>
                <Select value={value} onValueChange={(v) => setCategory(v as ExpenseCategory)} disabled={editing}>
                  <SelectTrigger id="bud-category" className={cn(controlClass, "w-full")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {free.map((c) => {
                      const Icon = TRANSACTION_CATEGORY_STYLE[c].icon
                      return (
                        <SelectItem key={c} value={c}>
                          <Icon className="text-muted-foreground" aria-hidden />
                          {t(`finance.category.${c}`)}
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField id="bud-limit" label={t("budgets.fieldLimit")} error={error}>
                <AmountInput
                  id="bud-limit"
                  autoFocus
                  size="lg"
                  value={limit}
                  invalid={!!error}
                  describedBy={error ? "bud-limit-error" : undefined}
                  onChange={(v) => {
                    setLimit(v)
                    setError(undefined)
                  }}
                />
              </FormField>
            </>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" size="lg" disabled={free.length === 0}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function MonthlyBudgetDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t, locale } = useI18n()
  const data = useAppData()
  const [limit, setLimit] = useState<number | null>(null)
  const [error, setError] = useState<string>()
  const value = limit ?? data?.profile.monthlyBudget ?? 0

  function submit(event: FormEvent) {
    event.preventDefault()
    const code = validateAmount(value)
    if (code) return setError(financeErrorMessage(code, t))
    setMonthlyBudget(value)
    toast.success(t("budgets.monthlySaved"), { description: formatMoney(value, locale) })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-5" noValidate>
          <DialogHeader>
            <DialogTitle>{t("budgets.monthly")}</DialogTitle>
            <DialogDescription>{t("budgets.monthlyDescription")}</DialogDescription>
          </DialogHeader>
          <FormField id="mb-limit" label={t("budgets.fieldLimit")} error={error}>
            <AmountInput
              id="mb-limit"
              autoFocus
              size="lg"
              value={value}
              invalid={!!error}
              describedBy={error ? "mb-limit-error" : undefined}
              onChange={(v) => {
                setLimit(v)
                setError(undefined)
              }}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" size="lg">
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
