"use client"

import { ChevronsUpDown, Layers, Plus, RotateCcw, Settings } from "lucide-react"
import Link from "next/link"
import { useDialogs } from "@/components/providers/dialogs-provider"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { useAppData } from "@/hooks/use-app-data"
import { useSwitchWorkspace, useWorkspaceMeta } from "@/hooks/use-workspace"
import { useI18n } from "@/i18n/use-i18n"
import { cn } from "@/lib/utils"

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}

interface UserMenuProps {
  /** "sidebar": full row with name (collapses with the rail); "compact": avatar only. */
  variant: "sidebar" | "sidebar-full" | "compact"
}

export function UserMenu({ variant }: UserMenuProps) {
  const data = useAppData()
  const { t } = useI18n()
  const { openDialog } = useDialogs()
  const profile = data?.profile
  const meta = useWorkspaceMeta()
  const switchTo = useSwitchWorkspace()
  // Not an account: the subtitle names the browser-local demo workspace.
  const workspace = meta?.current?.name ?? ""

  const avatar = (
    <Avatar className="size-8 rounded-lg">
      <AvatarFallback className="rounded-lg bg-linear-to-br from-chart-2/40 to-primary/40 text-xs font-semibold text-foreground">
        {profile ? initials(profile.name) : ""}
      </AvatarFallback>
    </Avatar>
  )

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("topbar.account")}
        className={cn(
          "flex items-center gap-3 rounded-lg text-left outline-none transition-colors hover:bg-sidebar-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-sidebar-accent/60",
          variant === "compact" ? "p-0.5" : "w-full p-2",
          variant === "sidebar" && "justify-center lg:justify-start",
        )}
      >
        {avatar}
        {variant !== "compact" && (
          <>
            <span className={cn("min-w-0 flex-1", variant === "sidebar" && "hidden lg:block")}>
              {profile ? (
                <>
                  <span className="block truncate text-sm font-medium">{profile.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{workspace}</span>
                </>
              ) : (
                <>
                  <Skeleton className="mb-1 h-3.5 w-20" />
                  <Skeleton className="h-3 w-28" />
                </>
              )}
            </span>
            <ChevronsUpDown
              className={cn("size-4 text-muted-foreground", variant === "sidebar" && "hidden lg:block")}
              aria-hidden
            />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={variant === "compact" ? "end" : "start"} side={variant === "compact" ? "bottom" : "top"} className="w-60">
        <DropdownMenuLabel className="flex items-center gap-3 py-2 font-normal">
          {avatar}
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-foreground">{profile?.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{workspace}</span>
          </span>
        </DropdownMenuLabel>
        <p className="px-2 pb-2 text-xs text-muted-foreground">{t("workspace.notAccount")}</p>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger disabled={!meta?.current}>
            <Layers aria-hidden />
            <span className="min-w-0 flex-1 truncate">{t("workspace.list")}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-60">
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{t("workspace.label")}</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={meta?.current?.id ?? ""} onValueChange={(id) => void switchTo(id)}>
              {meta?.workspaces.map((w) => (
                <DropdownMenuRadioItem key={w.id} value={w.id}>
                  <span className="truncate">{w.name}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => openDialog({ type: "workspaceName" })}>
              <Plus aria-hidden />
              {t("workspace.create")}
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings#workspaces">
                <Settings aria-hidden />
                {t("workspace.manage")}
              </Link>
            </DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings aria-hidden />
            {t("profile.settings")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openDialog({ type: "reset" })}>
          <RotateCcw aria-hidden />
          {t("profile.resetDemo")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
