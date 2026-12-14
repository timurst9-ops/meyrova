import {
  CalendarDays,
  LayoutDashboard,
  Settings,
  Sparkles,
  SquareCheckBig,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react"
import type { TranslationKey } from "@/i18n"

export interface NavItem {
  href: string
  label: TranslationKey
  icon: LucideIcon
}

export const NAV_GROUPS: { label: TranslationKey; items: NavItem[] }[] = [
  {
    label: "nav.workspace",
    items: [
      { href: "/", label: "nav.dashboard", icon: LayoutDashboard },
      { href: "/tasks", label: "nav.tasks", icon: SquareCheckBig },
      { href: "/calendar", label: "nav.calendar", icon: CalendarDays },
      { href: "/finance", label: "nav.finance", icon: Wallet },
      { href: "/goals", label: "nav.goals", icon: Target },
    ],
  },
  {
    label: "nav.tools",
    items: [
      { href: "/assistant", label: "nav.assistant", icon: Sparkles },
      { href: "/settings", label: "nav.settings", icon: Settings },
    ],
  },
]

export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items)

export function isActivePath(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)
}
