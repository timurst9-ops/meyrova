"use client"

import { ArchiveRestore, RotateCcw } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { useDialogs } from "@/components/providers/dialogs-context"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useWorkspaceMeta } from "@/hooks/use-workspace"
import type { TranslationKey } from "@/i18n"
import { useI18n } from "@/i18n/use-i18n"
import { listBackups, restoreBackup } from "@/lib/app-store"
import { formatDate } from "@/lib/format"

const REASON_LABEL: Record<string, TranslationKey> = {
  legacy: "workspace.reasonLegacy",
  corrupted: "workspace.reasonCorrupted",
  "before-restore": "workspace.reasonBeforeRestore",
}

/** Settings → Data: which Demo Workspace this browser uses, reset and backups. */
export function WorkspacePanel() {
  const { t, locale } = useI18n()
  const { openDialog } = useDialogs()
  const meta = useWorkspaceMeta()
  const [confirmKey, setConfirmKey] = useState<string | null>(null)

  // Backups live in localStorage, so read them only on the client (meta !== null).
  // Re-read on every render: meta changes (revision bumps) re-render this panel.
  const backups = meta ? listBackups() : []

  function restore(key: string) {
    if (restoreBackup(key)) toast.success(t("workspace.restored"))
    else toast.error(t("workspace.restoreFailed"))
    setConfirmKey(null)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1.5 text-sm">
          <p className="text-muted-foreground">{t("settings.dataHint")}</p>
          {meta ? (
            <p className="text-xs text-muted-foreground">
              {t("workspace.id")}: <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">{meta.workspaceId.slice(0, 8)}</code>
              {" · "}
              {t("workspace.revision", { revision: meta.revision })}
              {" · "}
              {t("workspace.synced")}
            </p>
          ) : (
            <Skeleton className="h-3.5 w-64" />
          )}
        </div>
        <Button variant="outline" size="lg" className="shrink-0" onClick={() => openDialog({ type: "reset" })}>
          <RotateCcw aria-hidden />
          {t("profile.resetDemo")}
        </Button>
      </div>

      {backups.length > 0 && (
        <div className="border-t pt-4">
          <p className="text-sm font-medium">{t("workspace.backups")}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("workspace.backupsHint")}</p>
          <ul className="mt-3 flex flex-col gap-2">
            {backups.map((b) => {
              const reason = REASON_LABEL[b.reason] ?? (b.reason.startsWith("v") ? "workspace.reasonUpgrade" : "workspace.reasonLegacy")
              const date = new Date(b.createdAt)
              return (
                <li key={b.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2 text-sm">
                  <ArchiveRestore className="size-4 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1">
                    {Number.isNaN(date.getTime()) ? b.createdAt : formatDate(date, "d MMM yyyy, HH:mm", locale)}
                    <span className="text-muted-foreground"> · {t(reason)} · {Math.ceil(b.size / 1024)} KB</span>
                  </span>
                  {confirmKey === b.key ? (
                    <span className="flex gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setConfirmKey(null)}>
                        {t("common.cancel")}
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => restore(b.key)}>
                        {t("workspace.restoreConfirm")}
                      </Button>
                    </span>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setConfirmKey(b.key)}>
                      {t("workspace.restore")}
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
