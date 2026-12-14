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
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAppData } from "@/hooks/use-app-data"
import { useI18n } from "@/i18n/use-i18n"
import { FinanceError, addAccount, updateAccount } from "@/lib/app-store"
import { ACCOUNT_TYPES, ACCOUNT_TYPE_STYLE } from "@/lib/categories"
import { CURRENCIES, MAX_AMOUNT, accountBalances } from "@/lib/finance"
import { cn } from "@/lib/utils"
import type { Account, AccountType, CurrencyCode } from "@/types"
import { AmountInput } from "./amount-input"
import { financeErrorMessage } from "./finance-feedback"

interface AccountDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  account?: Account
}

export function AccountDialog({ open, onOpenChange, account }: AccountDialogProps) {
  const { t } = useI18n()
  const data = useAppData()
  const currentBalance = account && data ? (accountBalances([account], data.transactions).get(account.id) ?? 0) : 0
  const hasTransactions = !!account && !!data?.transactions.some((tx) => tx.accountId === account.id || tx.toAccountId === account.id)

  const [name, setName] = useState(account?.name ?? "")
  const [institution, setInstitution] = useState(account?.institution ?? "")
  const [type, setType] = useState<AccountType>(account?.type ?? "card")
  const [currency, setCurrency] = useState<CurrencyCode>(account?.currency ?? "UZS")
  // Balance is typed as a non-negative amount; existing negative balances are kept as is.
  const [balance, setBalance] = useState<number | null>(null)
  const [errors, setErrors] = useState<{ name?: string; balance?: string }>({})
  const balanceValue = balance ?? currentBalance

  function submit(event: FormEvent) {
    event.preventDefault()
    const nextErrors = {
      name: name.trim() ? undefined : t("financeErrors.nameRequired"),
      balance:
        balanceValue > MAX_AMOUNT ? t("financeErrors.amountTooLarge") : balance !== null && balance < 0 ? t("financeErrors.balanceInvalid") : undefined,
    }
    setErrors(nextErrors)
    if (nextErrors.name || nextErrors.balance) return
    const input = { name: name.trim(), institution: institution.trim() || undefined, type, currency, balance: balanceValue }
    if (account) {
      try {
        updateAccount(account.id, input)
      } catch (error) {
        toast.error(error instanceof FinanceError ? financeErrorMessage(error.code, t) : t("financeErrors.generic"))
        onOpenChange(false)
        return
      }
      toast.success(t("accounts.updated"), { description: input.name })
    } else {
      addAccount(input)
      toast.success(t("accounts.created"), { description: input.name })
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-5" noValidate>
          <DialogHeader>
            <DialogTitle>{account ? t("accounts.edit") : t("accounts.new")}</DialogTitle>
            <DialogDescription>{t("accounts.description")}</DialogDescription>
          </DialogHeader>

          <FormField id="acc-name" label={t("accounts.fieldName")} error={errors.name}>
            <Input
              id="acc-name"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setErrors((prev) => ({ ...prev, name: undefined }))
              }}
              placeholder={t("accounts.fieldNamePlaceholder")}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "acc-name-error" : undefined}
              className={controlClass}
              maxLength={40}
            />
          </FormField>

          <FormField id="acc-institution" label={t("accounts.fieldInstitution")} hint={t("common.optional")}>
            <Input
              id="acc-institution"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder={t("accounts.fieldInstitutionPlaceholder")}
              className={controlClass}
              maxLength={40}
              autoComplete="off"
            />
          </FormField>

          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <FormField id="acc-type" label={t("accounts.fieldType")}>
              <Select value={type} onValueChange={(v) => setType(v as AccountType)}>
                <SelectTrigger id="acc-type" className={cn(controlClass, "w-full")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNT_TYPES.map((value) => {
                    const Icon = ACCOUNT_TYPE_STYLE[value].icon
                    return (
                      <SelectItem key={value} value={value}>
                        <Icon className="text-muted-foreground" aria-hidden />
                        {t(`accounts.type.${value}`)}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </FormField>
            <FormField id="acc-currency" label={t("accounts.fieldCurrency")}>
              <Select value={currency} onValueChange={(v) => setCurrency(v as CurrencyCode)} disabled={hasTransactions}>
                <SelectTrigger id="acc-currency" className={cn(controlClass, "w-full")} title={hasTransactions ? t("accounts.currencyLocked") : undefined}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>
          {hasTransactions && <p className="-mt-3 text-xs text-muted-foreground">{t("accounts.currencyLocked")}</p>}

          <FormField id="acc-balance" label={t("accounts.fieldBalance")} error={errors.balance}>
            <AmountInput
              id="acc-balance"
              value={Math.max(0, balanceValue)}
              currency={currency}
              invalid={!!errors.balance}
              describedBy={errors.balance ? "acc-balance-error" : undefined}
              onChange={(v) => {
                setBalance(v)
                setErrors((prev) => ({ ...prev, balance: undefined }))
              }}
            />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" size="lg">
              {account ? t("txPage.saveChanges") : t("accounts.add")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
