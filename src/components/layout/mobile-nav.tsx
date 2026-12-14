"use client"

import { Menu } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { useI18n } from "@/i18n/use-i18n"
import { LogoMark } from "./logo"
import { SidebarNav } from "./sidebar-nav"
import { UserMenu } from "./user-menu"

export function MobileNav() {
  const [open, setOpen] = useState(false)
  const { t } = useI18n()
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="md:hidden" aria-label={t("nav.openMenu")}>
          <Menu aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 gap-0 bg-sidebar p-0">
        <SheetHeader className="h-16 flex-row items-center border-b px-4">
          <SheetTitle asChild>
            <Link href="/" onClick={() => setOpen(false)} className="flex items-center gap-2.5">
              <LogoMark />
              <span className="text-[15px] font-semibold tracking-[0.14em]">{t("app.name")}</span>
            </Link>
          </SheetTitle>
          <SheetDescription className="sr-only">{t("nav.mainNavigation")}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <SidebarNav variant="full" onNavigate={() => setOpen(false)} />
        </div>
        <div className="border-t p-3">
          <UserMenu variant="sidebar-full" />
        </div>
      </SheetContent>
    </Sheet>
  )
}
