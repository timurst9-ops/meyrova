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
import { useAppData } from "@/hooks/use-app-data"
import { useI18n } from "@/i18n/use-i18n"
import { deleteAccount } from "@/lib/app-store"
import type { Account } from "@/types"

export function AccountDeleteDialog({ account, onOpenChange }: { account: Account | null; onOpenChange: (open: boolean) => void }) {
  const { t } = useI18n()
  const data = useAppData()
  const count = account ? (data?.transactions.filter((tx) => tx.accountId === account.id || tx.toAccountId === account.id).length ?? 0) : 0

  return (
    <Dialog open={!!account} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("accounts.deleteTitle", { name: account?.name ?? "" })}</DialogTitle>
          <DialogDescription>{t("accounts.deleteBody", { count })}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="destructive"
            size="lg"
            onClick={() => {
              if (!account) return
              const undo = deleteAccount(account.id)
              toast(t("accounts.deleted"), { description: account.name, action: { label: t("tasks.undo"), onClick: undo } })
              onOpenChange(false)
            }}
          >
            {t("accounts.delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
