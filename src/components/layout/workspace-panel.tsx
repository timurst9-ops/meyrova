"use client"

import { ArchiveRestore, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { useDialogs } from "@/components/providers/dialogs-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useSwitchWorkspace, useWorkspaceMeta } from "@/hooks/use-workspace"
import type { TranslationKey } from "@/i18n"
import { useI18n } from "@/i18n/use-i18n"
import { listBackups, restoreBackup } from "@/lib/app-store"
import { formatDate } from "@/lib/format"
import type { BackupInfo } from "@/lib/workspace/store"

const REASON_LABEL: Record<string, TranslationKey> = {
  legacy: "workspace.reasonLegacy",
  corrupted: "workspace.reasonCorrupted",
  "before-restore": "workspace.reasonBeforeRestore",
  "before-reset": "workspace.reasonBeforeReset",
}

/** Settings → Data: this browser's Demo Workspaces, reset and backups. */
export function WorkspacePanel() {
  const { t, locale } = useI18n()
  const { openDialog } = useDialogs()
  const meta = useWorkspaceMeta()
  const switchTo = useSwitchWorkspace()
  const current = meta?.current ?? null
  const workspaces = meta?.workspaces ?? []

  const date = (iso: string) => {
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? iso : formatDate(d, "d MMM yyyy, HH:mm", locale)
  }

  return (
    <div id="workspaces" className="flex scroll-mt-24 flex-col gap-5">
      <p className="text-sm text-muted-foreground">{t("settings.dataHint")}</p>

      {/* Current workspace */}
      <div className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-xs text-muted-foreground">{t("workspace.current")}</p>
          {current ? (
            <>
              <p className="truncate font-medium">{current.name}</p>
              <p className="text-xs text-muted-foreground">
                {t("workspace.id")} <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">{current.id.slice(0, 8)}</code>
                {" · "}
                {t("workspace.revision", { revision: current.revision })}
              </p>
            </>
          ) : (
            <Skeleton className="h-4 w-40" />
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!current}
            onClick={() => {
              const info = workspaces.find((w) => w.id === current?.id)
              if (info) openDialog({ type: "workspaceName", workspace: info })
            }}
          >
            <Pencil aria-hidden />
            {t("workspace.rename")}
          </Button>
          <Button variant="outline" disabled={!current} onClick={() => openDialog({ type: "reset" })}>
            <RotateCcw aria-hidden />
            {t("profile.resetDemo")}
          </Button>
        </div>
      </div>

      {/* All workspaces of this browser */}
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium">{t("workspace.list")}</p>
          <Button size="sm" variant="outline" disabled={!current} onClick={() => openDialog({ type: "workspaceName" })}>
            <Plus aria-hidden />
            {t("workspace.create")}
          </Button>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t("workspace.tabsHint")} {t("workspace.synced")}
        </p>
        <ul className="mt-3 flex flex-col gap-2" aria-label={t("workspace.list")}>
          {workspaces.map((w) => {
            const isCurrent = w.id === current?.id
            return (
              <li key={w.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border px-3 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{w.name}</span>
                  <span className="block text-xs text-muted-foreground">{date(w.createdAt)}</span>
                </span>
                {isCurrent ? (
                  <Badge variant="secondary">{t("workspace.opened")}</Badge>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => void switchTo(w.id)}>
                    {t("workspace.open")}
                  </Button>
                )}
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`${t("workspace.delete")}: ${w.name}`}
                  title={workspaces.length <= 1 ? t("workspace.deleteLast") : undefined}
                  disabled={workspaces.length <= 1}
                  onClick={() => openDialog({ type: "workspaceDelete", workspace: w })}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            )
          })}
          {workspaces.length === 0 && <Skeleton className="h-12 w-full" />}
        </ul>
      </div>

      {current && <BackupList key={current.token} revision={current.revision} format={date} />}
    </div>
  )
}

/** Backups of the open workspace; re-read whenever its data changes. */
function BackupList({ revision, format }: { revision: number; format: (iso: string) => string }) {
  const { t } = useI18n()
  const [backups, setBackups] = useState<BackupInfo[] | null>(null)
  const [confirmKey, setConfirmKey] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    listBackups().then(
      (list) => alive && setBackups(list),
      () => alive && setBackups([]),
    )
    return () => {
      alive = false
    }
  }, [revision])

  async function restore(key: string) {
    setConfirmKey(null)
    if (await restoreBackup(key)) toast.success(t("workspace.restored"))
    else toast.error(t("workspace.restoreFailed"))
  }

  return (
    <div className="border-t pt-4">
      <p className="text-sm font-medium">{t("workspace.backups")}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{t("workspace.backupsHint")}</p>
      {backups === null ? (
        <Skeleton className="mt-3 h-10 w-full" />
      ) : backups.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">{t("workspace.noBackups")}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {backups.map((b) => {
            const reason = REASON_LABEL[b.reason] ?? "workspace.reasonUpgrade"
            return (
              <li key={b.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2 text-sm">
                <ArchiveRestore className="size-4 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1">
                  {format(b.createdAt)}
                  <span className="text-muted-foreground">
                    {" · "}
                    {t(reason)} · {Math.max(1, Math.ceil(b.size / 1024))} KB
                  </span>
                </span>
                {confirmKey === b.key ? (
                  <span className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setConfirmKey(null)}>
                      {t("common.cancel")}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => void restore(b.key)}>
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
      )}
    </div>
  )
}
