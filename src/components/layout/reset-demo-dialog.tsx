"use client"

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
import { useI18n } from "@/i18n/use-i18n"
import { resetDemoData } from "@/lib/app-store"

export function ResetDemoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useI18n()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("profile.resetConfirmTitle")}</DialogTitle>
          <DialogDescription>{t("profile.resetConfirmBody")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="destructive"
            size="lg"
            onClick={() => {
              resetDemoData()
              toast.success(t("profile.resetDone"))
              onOpenChange(false)
            }}
          >
            {t("profile.resetDemo")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
