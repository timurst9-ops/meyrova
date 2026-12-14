"use client"

import { Input } from "@/components/ui/input"
import { useI18n } from "@/i18n/use-i18n"
import { MAX_AMOUNT } from "@/lib/finance"
import { currencyLabel, formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { CurrencyCode } from "@/types"

interface AmountInputProps {
  id: string
  value: number
  onChange: (value: number) => void
  currency?: CurrencyCode
  invalid?: boolean
  describedBy?: string
  size?: "md" | "lg"
  autoFocus?: boolean
  className?: string
}

/**
 * Integer money input with live thousands separators. Only digits are
 * accepted, so negative values and decimals cannot be typed.
 */
export function AmountInput({ id, value, onChange, currency = "UZS", invalid, describedBy, size = "md", autoFocus, className }: AmountInputProps) {
  const { locale } = useI18n()
  const maxDigits = String(MAX_AMOUNT).length
  return (
    <div className={cn("relative", className)}>
      <Input
        id={id}
        autoFocus={autoFocus}
        inputMode="numeric"
        autoComplete="off"
        value={value ? formatNumber(value, locale) : ""}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, maxDigits)
          onChange(digits ? Number(digits) : 0)
        }}
        placeholder="0"
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={cn(
          "h-10 rounded-lg pr-16 tabular-nums",
          size === "lg" && "h-12 text-lg font-semibold md:text-lg",
        )}
      />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
        {currencyLabel(currency, locale)}
      </span>
    </div>
  )
}
