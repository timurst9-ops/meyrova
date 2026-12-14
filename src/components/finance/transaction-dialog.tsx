"use client"

import { WalletCards } from "lucide-react"
import { useState, type FormEvent } from "react"
import { toast } from "sonner"
import { EmptyState } from "@/components/common/empty-state"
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
import { useAppData } from "@/hooks/use-app-data"
import { useNow } from "@/hooks/use-now"
import { useI18n } from "@/i18n/use-i18n"
import { FinanceError, addTransaction, updateTransaction } from "@/lib/app-store"
import { TRANSACTION_CATEGORY_STYLE, categoriesFor } from "@/lib/categories"
import { combineDateTime, toDateKey } from "@/lib/dates"
import { accountBalances, validateAmount } from "@/lib/finance"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useDialogs } from "@/components/providers/dialogs-context"
import type { EntryType, Transaction, TransactionCategory } from "@/types"
import { AccountSelect } from "./account-select"
import { AmountInput } from "./amount-input"
import { announceBudgetAlerts, financeErrorMessage } from "./finance-feedback"

interface TransactionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultType: EntryType
  /** Edit mode when provided */
  transaction?: Transaction
  defaultAccountId?: string
}

type Errors = { amount?: string; title?: string; account?: string; date?: string }

export function TransactionDialog({ open, onOpenChange, defaultType, transaction, defaultAccountId }: TransactionDialogProps) {
  const { t, locale } = useI18n()
  const { openDialog } = useDialogs()
  const data = useAppData()
  const now = useNow()
  const editing = transaction && transaction.type !== "transfer" ? transaction : undefined

  const [type, setType] = useState<EntryType>((editing?.type as EntryType) ?? defaultType)
  const [amount, setAmount] = useState(editing?.amount ?? 0)
  const [title, setTitle] = useState(editing?.title ?? "")
  const [category, setCategory] = useState<TransactionCategory>(editing?.category ?? categoriesFor(defaultType)[0])
  const [accountId, setAccountId] = useState<string | null>(editing?.accountId ?? defaultAccountId ?? null)
  const [date, setDate] = useState<string | null>(editing ? toDateKey(new Date(editing.date)) : null)
  const [errors, setErrors] = useState<Errors>({})

  const accounts = data?.accounts ?? []
  const selectedAccountId = accountId ?? accounts[0]?.id ?? ""
  const account = accounts.find((a) => a.id === selectedAccountId)
  const dateValue = date ?? (now ? toDateKey(now) : "")
  const balances = data ? accountBalances(data.accounts, data.transactions) : undefined

  function changeType(next: EntryType) {
    setType(next)
    setCategory(categoriesFor(next)[0])
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const today = toDateKey(new Date())
    const amountError = validateAmount(amount)
    const nextErrors: Errors = {
      amount: amountError ? financeErrorMessage(amountError, t) : undefined,
      title: title.trim() ? undefined : t("financeErrors.titleRequired"),
      account: account ? undefined : t("financeErrors.accountRequired"),
      date: dateValue && dateValue > today ? t("financeErrors.dateInvalid") : undefined,
    }
    setErrors(nextErrors)
    if (Object.values(nextErrors).some(Boolean) || !account) return

    const key = dateValue || today
    // Keep the original time when editing; use "now" for today's new entries.
    const when = editing
      ? combineDateTime(key, toTimeOf(editing.date))
      : key === today
        ? new Date()
        : combineDateTime(key, "12:00")
    const payload = { title: title.trim(), amount, type, category, date: when.toISOString(), accountId: account.id }

    try {
      const alerts = editing ? updateTransaction(editing.id, payload) : addTransaction(payload).alerts
      toast.success(editing ? t("txPage.updated") : t("finance.created"), {
        description: `${payload.title} · ${formatMoney(type === "income" ? amount : -amount, locale, { signed: true, currency: account.currency })}`,
      })
      announceBudgetAlerts(alerts, t, locale)
      onOpenChange(false)
    } catch (error) {
      setErrors({ amount: error instanceof FinanceError ? financeErrorMessage(error.code, t) : t("financeErrors.generic") })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {data && accounts.length === 0 ? (
          <div className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{t("finance.newTransaction")}</DialogTitle>
              <DialogDescription className="sr-only">{t("txPage.noAccountsHint")}</DialogDescription>
            </DialogHeader>
            <EmptyState
              icon={WalletCards}
              title={t("txPage.noAccounts")}
              description={t("txPage.noAccountsHint")}
              action={<Button onClick={() => openDialog({ type: "account" })}>{t("accounts.add")}</Button>}
            />
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-5" noValidate>
            <DialogHeader>
              <DialogTitle>{editing ? t("txPage.editTransaction") : t("finance.newTransaction")}</DialogTitle>
              <DialogDescription>
                {editing ? t("txPage.editDescription") : t("finance.newTransactionDescription")}
              </DialogDescription>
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
              <AmountInput
                id="tx-amount"
                autoFocus
                size="lg"
                value={amount}
                currency={account?.currency}
                invalid={!!errors.amount}
                describedBy={errors.amount ? "tx-amount-error" : undefined}
                onChange={(v) => {
                  setAmount(v)
                  setErrors((prev) => ({ ...prev, amount: undefined }))
                }}
              />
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

            <FormField id="tx-account" label={t("txPage.fieldAccount")} error={errors.account}>
              <AccountSelect
                id="tx-account"
                value={selectedAccountId}
                onChange={(id) => {
                  setAccountId(id)
                  setErrors((prev) => ({ ...prev, account: undefined }))
                }}
                accounts={accounts}
                balances={balances}
                invalid={!!errors.account}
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
              <FormField id="tx-date" label={t("finance.fieldDate")} error={errors.date}>
                <Input
                  id="tx-date"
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

            <DialogFooter>
              <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" size="lg">
                {editing ? t("txPage.saveChanges") : type === "income" ? t("finance.addIncome") : t("finance.addExpense")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

function toTimeOf(iso: string): string {
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

