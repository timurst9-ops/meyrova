"use client"

import { motion } from "framer-motion"
import { BarChart3, CreditCard, LayoutGrid, PiggyBank, Receipt, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"
import type { TranslationKey } from "@/i18n"
import { useI18n } from "@/i18n/use-i18n"
import { cn } from "@/lib/utils"

const ITEMS: { href: string; label: TranslationKey; icon: LucideIcon }[] = [
  { href: "/finance", label: "financeNav.overview", icon: LayoutGrid },
  { href: "/finance/transactions", label: "financeNav.transactions", icon: Receipt },
  { href: "/finance/accounts", label: "financeNav.accounts", icon: CreditCard },
  { href: "/finance/budgets", label: "financeNav.budgets", icon: PiggyBank },
  { href: "/finance/analytics", label: "financeNav.analytics", icon: BarChart3 },
]

/** Section tabs for the Finance area. Scrolls horizontally on small screens. */
export function FinanceNav() {
  const { t } = useI18n()
  const pathname = usePathname()
  const activeRef = useRef<HTMLAnchorElement>(null)
  // Keep the current tab visible when the strip scrolls on small screens.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [pathname])
  return (
    <nav aria-label={t("financeNav.label")} className="scrollbar-thin -mx-1 overflow-x-auto px-1 pb-1">
      <ul className="flex w-max min-w-full gap-1 rounded-xl border bg-muted/40 p-1 sm:min-w-0">
        {ITEMS.map((item) => {
          const active = pathname === item.href
          return (
            <li key={item.href} className="relative">
              {active && (
                <motion.span
                  layoutId="finance-nav-active"
                  className="absolute inset-0 rounded-lg bg-card shadow-card"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  aria-hidden
                />
              )}
              <Link
                href={item.href}
                ref={active ? activeRef : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <item.icon className="size-3.5" aria-hidden />
                {t(item.label)}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
