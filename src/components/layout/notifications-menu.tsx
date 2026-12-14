"use client"

import { formatDistanceToNowStrict } from "date-fns"
import { AnimatePresence, motion } from "framer-motion"
import { Bell, BellOff, CalendarDays, CheckCheck, Info, SquareCheckBig, Wallet, type LucideIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { EmptyState } from "@/components/common/empty-state"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useAppData } from "@/hooks/use-app-data"
import { useI18n } from "@/i18n/use-i18n"
import { clearNotifications, markAllNotificationsRead, markNotificationRead } from "@/lib/app-store"
import { cn } from "@/lib/utils"
import type { NotificationKind } from "@/types"

const KIND_ICON: Record<NotificationKind, LucideIcon> = {
  task: SquareCheckBig,
  event: CalendarDays,
  finance: Wallet,
  system: Info,
}

export function NotificationsMenu() {
  const data = useAppData()
  const { t, meta } = useI18n()
  const router = useRouter()
  const [open, setOpen] = useState(false)

  const notifications = data?.notifications ?? []
  const unread = notifications.filter((n) => !n.read).length
  const label = unread ? `${t("topbar.notifications")} — ${t("notifications.unread", { count: unread })}` : t("topbar.notifications")

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="relative" aria-label={label}>
          <Bell aria-hidden />
          <AnimatePresence>
            {unread > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground ring-2 ring-background"
                aria-hidden
              >
                {unread}
              </motion.span>
            )}
          </AnimatePresence>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-1.5rem))] gap-0 p-0">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <div>
            <p className="text-sm font-medium">{t("notifications.title")}</p>
            {unread > 0 && <p className="text-xs text-muted-foreground">{t("notifications.unread", { count: unread })}</p>}
          </div>
          <div className="flex gap-1">
            {unread > 0 && (
              <Button variant="ghost" size="sm" onClick={markAllNotificationsRead}>
                <CheckCheck aria-hidden />
                {t("notifications.markAllRead")}
              </Button>
            )}
            {unread === 0 && notifications.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearNotifications}>
                {t("notifications.clear")}
              </Button>
            )}
          </div>
        </div>
        {notifications.length === 0 ? (
          <div className="p-3">
            <EmptyState icon={BellOff} title={t("notifications.empty")} description={t("notifications.emptyHint")} className="border-0" />
          </div>
        ) : (
          <ul className="scrollbar-thin max-h-96 overflow-y-auto p-1.5">
            {notifications.map((n) => {
              const Icon = KIND_ICON[n.kind]
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      markNotificationRead(n.id)
                      setOpen(false)
                      router.push(n.href)
                    }}
                    className="flex w-full gap-3 rounded-lg p-2.5 text-left transition-colors outline-none hover:bg-muted focus-visible:bg-muted"
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg",
                        n.read ? "bg-muted text-muted-foreground" : "bg-accent text-accent-foreground",
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={cn("truncate text-sm", n.read ? "text-muted-foreground" : "font-medium")}>{n.title}</span>
                        {!n.read && <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />}
                      </span>
                      <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>
                      <span className="mt-1 block text-[11px] text-muted-foreground/70">
                        {formatDistanceToNowStrict(new Date(n.createdAt), { addSuffix: true, locale: meta.date })}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
