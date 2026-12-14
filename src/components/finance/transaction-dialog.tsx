"use client"

import { useState, type FormEvent } from "react"
import { toast } from "sonner"
import { FormField, controlClass } from "@/components/common/form-field"
import { SegmentedControl } from "@/components/common/segmented-control"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useNow } from "@/hooks/use-now"
import { useI18n } from "@/i18n/use-i18n"
import { addTransaction } from "@/lib/app-store"
import { TRANSACTION_CATEGORY_STYLE, categoriesFor } from "@/lib/categories"
import { combineDateTime, toDateKey } from "@/lib/dates"
import { formatMoney, formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { TransactionCategory, TransactionType } from "@/types"

interface TransactionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultType: TransactionType
}

export function TransactionDialog({ open, onOpenChange, defaultType }: TransactionDialogProps) {
  const { t, locale } = useI18n()
  const now = useNow()
  const [type, setType] = useState<TransactionType>(defaultType)
  const [amount, setAmount] = useState(0)
  const [title, setTitle] = useState("")
  const [category, setCategory] = useState<TransactionCategory>(categoriesFor(defaultType)[0])
  const [date, setDate] = useState<string | null>(null)
  const [errors, setErrors] = useState<{ amount?: string; title?: string }>({})

  const dateValue = date ?? (now ? toDateKey(now) : "")

  function changeType(next: TransactionType) {
    setType(next)
    setCategory(categoriesFor(next)[0])
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const nextErrors = {
      amount: amount > 0 ? undefined : t("finance.amountRequired"),
      title: title.trim() ? undefined : t("finance.titleRequired"),
    }
    setErrors(nextErrors)
    if (nextErrors.amount || nextErrors.title) return

    const current = new Date()
    const key = dateValue || toDateKey(current)
    // Keep the current time for today's entries so they sort to the top.
    const when = key === toDateKey(current) ? current : combineDateTime(key, "12:00")
    addTransaction({ title: title.trim(), amount, type, category, date: when.toISOString() })
    toast.success(t("finance.created"), {
      description: `${title.trim()} · ${formatMoney(type === "income" ? amount : -amount, locale, { signed: true })}`,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-5" noValidate>
          <DialogHeader>
            <DialogTitle>{t("finance.newTransaction")}</DialogTitle>
            <DialogDescription>{t("finance.newTransactionDescription")}</DialogDescription>
          </DialogHeader>

          <SegmentedControl
            label={t("finance.type")}
            value={type}
            onChange={changeType}
            options={[
              { value: "expense", label: t("finance.typeExpense") },
              { value: "income", label: t("finance.typeIncome") },
            ]}
          />

          <FormField id="tx-amount" label={t("finance.fieldAmount")} error={errors.amount}>
            <div className="relative">
              <Input
                id="tx-amount"
                autoFocus
                inputMode="numeric"
                autoComplete="off"
                value={amount ? formatNumber(amount, locale) : ""}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 12)
                  setAmount(digits ? Number(digits) : 0)
                  setErrors((prev) => ({ ...prev, amount: undefined }))
                }}
                placeholder="0"
                aria-invalid={!!errors.amount}
                aria-describedby={errors.amount ? "tx-amount-error" : undefined}
                className={cn(controlClass, "h-12 pr-16 text-lg font-semibold tabular-nums md:text-lg")}
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                {t("finance.currency")}
              </span>
            </div>
          </FormField>

          <FormField id="tx-title" label={t("finance.fieldTitle")} error={errors.title}>
            <Input
              id="tx-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setErrors((prev) => ({ ...prev, title: undefined }))
              }}
              placeholder={t("finance.fieldTitlePlaceholder")}
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? "tx-title-error" : undefined}
              className={controlClass}
              maxLength={80}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField id="tx-category" label={t("finance.fieldCategory")}>
              <Select value={category} onValueChange={(v) => setCategory(v as TransactionCategory)}>
                <SelectTrigger id="tx-category" className={cn(controlClass, "w-full")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categoriesFor(type).map((c) => {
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
            <FormField id="tx-date" label={t("finance.fieldDate")}>
              <Input
                id="tx-date"
                type="date"
                value={dateValue}
                max={now ? toDateKey(now) : undefined}
                onChange={(e) => setDate(e.target.value)}
                className={controlClass}
              />
            </FormField>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" size="lg">
              {type === "income" ? t("finance.addIncome") : t("finance.addExpense")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
