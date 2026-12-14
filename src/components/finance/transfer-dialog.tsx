"use client"

import { ArrowDown } from "lucide-react"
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
import { Input } from "@/components/ui/input"
import { useAppData } from "@/hooks/use-app-data"
import { useNow } from "@/hooks/use-now"
import { useI18n } from "@/i18n/use-i18n"
import { FinanceError, saveTransfer } from "@/lib/app-store"
import { combineDateTime, toDateKey } from "@/lib/dates"
import { accountBalances, validateTransfer } from "@/lib/finance"
import { formatMoney } from "@/lib/format"
import type { Transaction } from "@/types"
import { AccountSelect } from "./account-select"
import { AmountInput } from "./amount-input"
import { financeErrorMessage } from "./finance-feedback"

interface TransferDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  transaction?: Transaction
  defaultFromId?: string
}

type Errors = { amount?: string; accounts?: string; date?: string }

export function TransferDialog({ open, onOpenChange, transaction, defaultFromId }: TransferDialogProps) {
  const { t, locale } = useI18n()
  const data = useAppData()
  const now = useNow()
  const editing = transaction?.type === "transfer" ? transaction : undefined
  const accounts = data?.accounts ?? []

  const [fromId, setFromId] = useState<string | null>(editing?.accountId ?? defaultFromId ?? null)
  const [toId, setToId] = useState<string | null>(editing?.toAccountId ?? null)
  const [amount, setAmount] = useState(editing?.amount ?? 0)
  const [note, setNote] = useState(editing?.title ?? "")
  const [date, setDate] = useState<string | null>(editing ? toDateKey(new Date(editing.date)) : null)
  const [errors, setErrors] = useState<Errors>({})

  const fromValue = fromId ?? accounts[0]?.id ?? ""
  const from = accounts.find((a) => a.id === fromValue)
  // Default destination: first other account in the same currency.
  const toValue =
    toId ?? accounts.find((a) => a.id !== fromValue && a.currency === from?.currency)?.id ?? accounts.find((a) => a.id !== fromValue)?.id ?? ""
  const dateValue = date ?? (now ? toDateKey(now) : "")

  const balances = data
    ? accountBalances(data.accounts, editing ? data.transactions.filter((t) => t.id !== editing.id) : data.transactions)
    : undefined
  const available = balances?.get(fromValue) ?? 0

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!data) return
    const today = toDateKey(new Date())
    const code = validateTransfer(data, { fromAccountId: fromValue, toAccountId: toValue, amount, excludeId: editing?.id })
    const availableText = from ? formatMoney(available, locale, { currency: from.currency }) : ""
    const nextErrors: Errors = {
      amount:
        code === "amountRequired" || code === "amountTooLarge" || code === "insufficientFunds"
          ? financeErrorMessage(code, t, { available: availableText })
          : undefined,
      accounts:
        code === "accountRequired" || code === "sameAccount" || code === "currencyMismatch"
          ? financeErrorMessage(code, t)
          : undefined,
      date: dateValue && dateValue > today ? t("financeErrors.dateInvalid") : undefined,
    }
    setErrors(nextErrors)
    if (code || nextErrors.date) return

    const key = dateValue || today
    const when = key === today && !editing ? new Date() : combineDateTime(key, editing ? toTime(editing.date) : "12:00")
    try {
      saveTransfer(
        { fromAccountId: fromValue, toAccountId: toValue, amount, date: when.toISOString(), title: note.trim() || t("transfer.defaultTitle") },
        editing?.id,
      )
      toast.success(editing ? t("transfer.updated") : t("transfer.created"), {
        description: `${from?.name} → ${accounts.find((a) => a.id === toValue)?.name} · ${formatMoney(amount, locale, { currency: from?.currency })}`,
      })
      onOpenChange(false)
    } catch (error) {
      setErrors({ amount: error instanceof FinanceError ? financeErrorMessage(error.code, t, { available: availableText }) : t("financeErrors.generic") })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-5" noValidate>
          <DialogHeader>
            <DialogTitle>{editing ? t("transfer.editTitle") : t("transfer.title")}</DialogTitle>
            <DialogDescription>{t("transfer.description")}</DialogDescription>
          </DialogHeader>

          {data && accounts.length < 2 ? (
            <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">{t("transfer.needTwo")}</p>
          ) : (
            <>
              <div className="grid gap-2">
                <FormField id="tr-from" label={t("transfer.from")} hint={from ? t("transfer.available", { amount: formatMoney(available, locale, { currency: from.currency }) }) : undefined}>
                  <AccountSelect
                    id="tr-from"
                    value={fromValue}
                    onChange={(id) => {
                      setFromId(id)
                      if (id === toValue) setToId(null)
                      setErrors({})
                    }}
                    accounts={accounts}
                    balances={balances}
                  />
                </FormField>
                <div className="flex justify-center" aria-hidden>
                  <span className="grid size-7 place-items-center rounded-full border bg-muted/50 text-muted-foreground">
                    <ArrowDown className="size-3.5" />
                  </span>
                </div>
                <FormField id="tr-to" label={t("transfer.to")} error={errors.accounts}>
                  <AccountSelect
                    id="tr-to"
                    value={toValue}
                    onChange={(id) => {
                      setToId(id)
                      setErrors({})
                    }}
                    accounts={accounts}
                    balances={balances}
                    disabledIds={[fromValue]}
                    invalid={!!errors.accounts}
                  />
                </FormField>
              </div>

              <FormField id="tr-amount" label={t("finance.fieldAmount")} error={errors.amount}>
                <AmountInput
                  id="tr-amount"
                  size="lg"
                  value={amount}
                  currency={from?.currency}
                  invalid={!!errors.amount}
                  describedBy={errors.amount ? "tr-amount-error" : undefined}
                  onChange={(v) => {
                    setAmount(v)
                    setErrors((prev) => ({ ...prev, amount: undefined }))
                  }}
                />
              </FormField>

              <div className="grid grid-cols-[1fr_auto] gap-3 max-sm:grid-cols-1">
                <FormField id="tr-note" label={t("transfer.note")}>
                  <Input
                    id="tr-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t("transfer.notePlaceholder")}
                    className={controlClass}
                    maxLength={80}
                  />
                </FormField>
                <FormField id="tr-date" label={t("finance.fieldDate")} error={errors.date}>
                  <Input
                    id="tr-date"
                    type="date"
                    value={dateValue}
                    max={now ? toDateKey(now) : undefined}
                    onChange={(e) => {
                      setDate(e.target.value)
                      setErrors((prev) => ({ ...prev, date: undefined }))
                    }}
                    aria-invalid={!!errors.date}
                    className={controlClass}
                  />
                </FormField>
              </div>
            </>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" size="lg" disabled={!data || accounts.length < 2}>
              {editing ? t("txPage.saveChanges") : t("transfer.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function toTime(iso: string): string {
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}
