"use client"

import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { useI18n } from "@/i18n/use-i18n"
import { LogoMark } from "./logo"
import { SidebarNav } from "./sidebar-nav"
import { UserMenu } from "./user-menu"

/** Desktop/tablet sidebar: icon rail on md, full width from lg. */
export function Sidebar() {
  const { t } = useI18n()
  return (
    <aside className="sticky top-0 hidden h-dvh w-[72px] shrink-0 flex-col border-r bg-sidebar md:flex lg:w-64">
      <div className="flex h-16 items-center justify-center px-4 lg:justify-start">
        <Link href="/" className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <LogoMark />
          <span className="hidden text-[15px] font-semibold tracking-[0.14em] lg:inline">{t("app.name")}</span>
          <Badge variant="secondary" className="hidden h-5 px-1.5 text-[10px] lg:inline-flex">
            {t("app.demoBadge")}
          </Badge>
        </Link>
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto px-3 py-4">
        <SidebarNav variant="rail" />
      </div>
      <div className="border-t p-3">
        <UserMenu variant="sidebar" />
      </div>
    </aside>
  )
}
