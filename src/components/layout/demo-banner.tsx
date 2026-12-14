"use client"

import { FlaskConical, RefreshCw, RotateCcw, TriangleAlert } from "lucide-react"
import { useDialogs } from "@/components/providers/dialogs-context"
import { Button } from "@/components/ui/button"
import { useWorkspaceMeta } from "@/hooks/use-workspace"
import { useI18n } from "@/i18n/use-i18n"

/**
 * Always-visible demo notice. The app is a public demo: data is fictional,
 * lives only in this browser's Demo Workspace, and can be reset at any time.
 * When a newer app version owns the stored data, this tab is read-only.
 * data-workspace-status exposes the storage state (used by e2e tests).
 */
export function DemoBanner() {
  const { t } = useI18n()
  const { openDialog } = useDialogs()
  const meta = useWorkspaceMeta()

  // Storage problems replace the regular notice: they change what the user can do.
  const issue = meta?.issue
  const alert =
    meta?.status === "readonly"
      ? { title: t("workspace.readonlyTitle"), body: t(issue === "versionChange" ? "workspace.versionChangeBody" : "workspace.readonlyBody"), reload: true }
      : meta?.status === "error"
        ? { title: t("workspace.failedTitle"), body: t("workspace.failedBody"), reload: true }
        : issue === "notPersistent"
          ? { title: t("workspace.notPersistentTitle"), body: t("workspace.notPersistentBody"), reload: false }
          : null

  if (alert) {
    return (
      <div role="alert" data-workspace-status={meta?.status} className="border-b border-warning/30 bg-warning/10">
        <div className="mx-auto flex w-full max-w-[1400px] items-center gap-3 px-4 py-2 sm:px-6 lg:px-8">
          <TriangleAlert className="size-4 shrink-0 text-warning" aria-hidden />
          <p className="min-w-0 flex-1 text-xs">
            <span className="font-medium">{alert.title}.</span> <span className="text-muted-foreground">{alert.body}</span>
          </p>
          {alert.reload && (
            <Button size="sm" className="h-7 shrink-0 px-2 text-xs" onClick={() => window.location.reload()}>
              <RefreshCw aria-hidden />
              {t("workspace.reload")}
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div role="region" aria-label={t("demo.badge")} data-workspace-status={meta?.status ?? "loading"} className="border-b bg-primary/[0.06]">
      <div className="mx-auto flex w-full max-w-[1400px] items-center gap-3 px-4 py-1.5 sm:px-6 lg:px-8">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary/12 px-2 py-0.5 text-xs font-medium text-primary">
          <FlaskConical className="size-3.5" aria-hidden />
          {t("demo.badge")}
        </span>
        <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          <span className="hidden md:inline">{t("demo.banner")}</span>
          <span className="md:hidden">{t("demo.bannerShort")}</span>
        </p>
        <Button variant="ghost" size="sm" className="h-7 shrink-0 px-2 text-xs" onClick={() => openDialog({ type: "reset" })}>
          <RotateCcw aria-hidden />
          <span className="max-sm:sr-only">{t("demo.reset")}</span>
        </Button>
      </div>
    </div>
  )
}
