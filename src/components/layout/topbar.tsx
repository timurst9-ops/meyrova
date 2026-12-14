"use client"

import { usePathname } from "next/navigation"
import { useI18n } from "@/i18n/use-i18n"
import { LanguageSwitcher } from "./language-switcher"
import { MobileNav } from "./mobile-nav"
import { NAV_ITEMS, isActivePath } from "./nav-config"
import { NotificationsMenu } from "./notifications-menu"
import { QuickAddMenu } from "./quick-add-menu"
import { ThemeSwitcher } from "./theme-switcher"
import { UserMenu } from "./user-menu"

export function Topbar() {
  const pathname = usePathname()
  const { t } = useI18n()
  const current = NAV_ITEMS.find((item) => isActivePath(pathname, item.href))
  const pageTitle = current ? t(current.label) : null

  return (
    <>
      {/* React 19 hoists <title> into <head>: localised tab title per section. */}
      <title>{pageTitle ? `${pageTitle} · MEYROVA` : "MEYROVA"}</title>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur-xl supports-backdrop-filter:bg-background/65 sm:px-6">
      <MobileNav />
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {current && (
          <>
            <current.icon className="hidden size-4 text-muted-foreground sm:block" aria-hidden />
            <p className="truncate text-sm font-medium">{t(current.label)}</p>
          </>
        )}
      </div>
      <div className="flex items-center gap-0.5 sm:gap-1">
        <QuickAddMenu />
        <div className="mx-1 hidden h-5 w-px bg-border sm:block" aria-hidden />
        <LanguageSwitcher />
        <ThemeSwitcher />
        <NotificationsMenu />
        <div className="ml-1 md:hidden">
          <UserMenu variant="compact" />
        </div>
      </div>
      </header>
    </>
  )
}
