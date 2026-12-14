"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useI18n } from "@/i18n/use-i18n"
import { cn } from "@/lib/utils"
import { NAV_GROUPS, isActivePath } from "./nav-config"

interface SidebarNavProps {
  /** "rail" collapses to icons below the lg breakpoint; "full" always shows labels. */
  variant: "rail" | "full"
  onNavigate?: () => void
}

export function SidebarNav({ variant, onNavigate }: SidebarNavProps) {
  const pathname = usePathname()
  const { t } = useI18n()
  const rail = variant === "rail"

  return (
    <nav aria-label={t("nav.mainNavigation")} className="flex flex-col gap-6">
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          <p
            className={cn(
              "px-3 pb-1 text-[11px] font-medium tracking-wider text-muted-foreground/80 uppercase",
              rail && "hidden lg:block",
            )}
          >
            {t(group.label)}
          </p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = isActivePath(pathname, item.href)
              const label = t(item.label)
              const link = (
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    rail && "justify-center px-0 lg:justify-start lg:px-3",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                  )}
                >
                  {active && (
                    <span className="absolute top-1/2 left-0 h-4 w-0.5 -translate-y-1/2 rounded-full bg-primary" aria-hidden />
                  )}
                  <item.icon
                    className={cn("size-4 shrink-0", active ? "text-primary" : "text-muted-foreground group-hover:text-foreground")}
                    aria-hidden
                  />
                  <span className={cn("truncate", rail && "sr-only lg:not-sr-only")}>{label}</span>
                </Link>
              )
              return (
                <li key={item.href}>
                  {rail ? (
                    <Tooltip>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right" className="lg:hidden">
                        {label}
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    link
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
