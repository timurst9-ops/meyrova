"use client"

import { useState, type FormEvent } from "react"
import { toast } from "sonner"
import { FormField, controlClass } from "@/components/common/form-field"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useI18n } from "@/i18n/use-i18n"
import { createWorkspace, deleteWorkspace, renameWorkspace } from "@/lib/app-store"
import type { WorkspaceInfo } from "@/lib/workspace/store"

/** Creates a workspace (no `workspace`) or renames the given one. */
export function WorkspaceNameDialog({
  open,
  workspace,
  onOpenChange,
}: {
  open: boolean
  workspace?: WorkspaceInfo
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useI18n()
  const [name, setName] = useState(workspace?.name ?? "")
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    if (workspace) {
      const ok = await renameWorkspace(workspace.id, name)
      if (ok) toast.success(t("workspace.renamed"))
      else toast.error(t("workspace.writeFailed"))
    } else {
      const created = await createWorkspace(name)
      if (created) toast.success(t("workspace.created", { name: created.name }))
      else toast.error(t("workspace.writeFailed"))
    }
    setBusy(false)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{t(workspace ? "workspace.renameTitle" : "workspace.createTitle")}</DialogTitle>
            {!workspace && <DialogDescription>{t("workspace.createBody")}</DialogDescription>}
          </DialogHeader>
          <FormField id="workspace-name" label={t("workspace.nameLabel")} hint={workspace ? undefined : t("common.optional")}>
            <Input
              id="workspace-name"
              className={controlClass}
              value={name}
              maxLength={60}
              autoFocus
              required={!!workspace}
              placeholder={t("workspace.namePlaceholder")}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" size="lg" disabled={busy || (!!workspace && !name.trim())}>
              {t(workspace ? "common.save" : "workspace.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function DeleteWorkspaceDialog({
  workspace,
  onOpenChange,
}: {
  workspace: WorkspaceInfo | null
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)

  async function confirm() {
    if (!workspace || busy) return
    setBusy(true)
    const ok = await deleteWorkspace(workspace.id)
    setBusy(false)
    if (ok) toast.success(t("workspace.deleted", { name: workspace.name }))
    else toast.error(t("workspace.deleteLast"))
    onOpenChange(false)
  }

  return (
    <Dialog open={!!workspace} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("workspace.deleteTitle", { name: workspace?.name ?? "" })}</DialogTitle>
          <DialogDescription>{t("workspace.deleteBody")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button variant="destructive" size="lg" disabled={busy} onClick={confirm}>
            {t("workspace.deleteConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
