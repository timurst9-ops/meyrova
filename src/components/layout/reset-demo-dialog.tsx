"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useWorkspaceMeta } from "@/hooks/use-workspace"
import { useI18n } from "@/i18n/use-i18n"
import { resetDemoData } from "@/lib/app-store"

/** Resets only the workspace open in this tab. */
export function ResetDemoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useI18n()
  const name = useWorkspaceMeta()?.current?.name ?? ""
  const [busy, setBusy] = useState(false)

  async function confirm() {
    if (busy) return
    setBusy(true)
    const ok = await resetDemoData()
    setBusy(false)
    if (ok) toast.success(t("profile.resetDone", { name }))
    else toast.error(t("workspace.writeFailed"))
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("profile.resetConfirmTitle")}</DialogTitle>
          <DialogDescription>{t("profile.resetConfirmBody", { name })}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button variant="destructive" size="lg" disabled={busy || !name} onClick={confirm}>
            {t("profile.resetDemo")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
