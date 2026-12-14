"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useI18n } from "@/i18n/use-i18n"
import { ACCOUNT_TYPE_STYLE } from "@/lib/categories"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Account } from "@/types"

interface AccountSelectProps {
  id: string
  value: string
  onChange: (id: string) => void
  accounts: Account[]
  balances?: Map<string, number>
  invalid?: boolean
  disabledIds?: string[]
}

export function AccountSelect({ id, value, onChange, accounts, balances, invalid, disabledIds = [] }: AccountSelectProps) {
  const { locale } = useI18n()
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} aria-invalid={invalid} className={cn("h-10 w-full rounded-lg")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {accounts.map((account) => {
          const style = ACCOUNT_TYPE_STYLE[account.type]
          const balance = balances?.get(account.id)
          return (
            <SelectItem key={account.id} value={account.id} disabled={disabledIds.includes(account.id)}>
              <style.icon style={{ color: style.color }} aria-hidden />
              <span className="truncate">{account.name}</span>
              {balance !== undefined && (
                <span className="ml-auto pl-2 text-xs text-muted-foreground tabular-nums">
                  {formatMoney(balance, locale, { currency: account.currency })}
                </span>
              )}
            </SelectItem>
          )
        })}
      </SelectContent>
    </Select>
  )
}
