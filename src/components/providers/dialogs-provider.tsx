"use client"

import { useCallback, useMemo, useState, type ReactNode } from "react"
import { EventDialog } from "@/components/events/event-dialog"
import { AccountDeleteDialog } from "@/components/finance/account-delete-dialog"
import { AccountDialog } from "@/components/finance/account-dialog"
import { BudgetDialog, MonthlyBudgetDialog } from "@/components/finance/budget-dialog"
import { TransactionDialog } from "@/components/finance/transaction-dialog"
import { TransferDialog } from "@/components/finance/transfer-dialog"
import { ResetDemoDialog } from "@/components/layout/reset-demo-dialog"
import { TaskDialog } from "@/components/tasks/task-dialog"
import { useWorkspaceMeta } from "@/hooks/use-workspace"
import { DialogsContext, type DialogRequest } from "./dialogs-context"

export { useDialogs, editTransactionRequest, type DialogRequest } from "./dialogs-context"

/** Hosts the app-wide create/edit dialogs so any button can open them. */
export function DialogsProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<DialogRequest | null>(null)
  // Bumped on every open so each dialog mounts with a fresh form.
  const [session, setSession] = useState(0)

  // A reset (here or in another tab) starts a new workspace: forms opened for
  // the old one must not save into it, so close them.
  const workspaceId = useWorkspaceMeta()?.workspaceId
  const [shownWorkspace, setShownWorkspace] = useState(workspaceId)
  if (workspaceId !== shownWorkspace) {
    setShownWorkspace(workspaceId)
    if (shownWorkspace !== undefined && active && active.type !== "reset") setActive(null)
  }

  const openDialog = useCallback((request: DialogRequest) => {
    setSession((s) => s + 1)
    setActive(request)
  }, [])

  const onOpenChange = useCallback((open: boolean) => {
    if (!open) setActive(null)
  }, [])

  const value = useMemo(() => ({ openDialog }), [openDialog])
  const req = active

  return (
    <DialogsContext.Provider value={value}>
      {children}
      <TaskDialog key={`task-${session}`} open={req?.type === "task"} onOpenChange={onOpenChange} />
      <TransactionDialog
        key={`tx-${session}`}
        open={req?.type === "transaction"}
        onOpenChange={onOpenChange}
        defaultType={req?.type === "transaction" ? (req.transactionType ?? "expense") : "expense"}
        transaction={req?.type === "transaction" ? req.transaction : undefined}
        defaultAccountId={req?.type === "transaction" ? req.accountId : undefined}
      />
      <TransferDialog
        key={`tr-${session}`}
        open={req?.type === "transfer"}
        onOpenChange={onOpenChange}
        transaction={req?.type === "transfer" ? req.transaction : undefined}
        defaultFromId={req?.type === "transfer" ? req.fromAccountId : undefined}
      />
      <AccountDialog
        key={`acc-${session}`}
        open={req?.type === "account"}
        onOpenChange={onOpenChange}
        account={req?.type === "account" ? req.account : undefined}
      />
      <AccountDeleteDialog
        account={req?.type === "accountDelete" ? req.account : null}
        onOpenChange={onOpenChange}
      />
      <BudgetDialog
        key={`bud-${session}`}
        open={req?.type === "budget"}
        onOpenChange={onOpenChange}
        category={req?.type === "budget" ? req.category : undefined}
      />
      <MonthlyBudgetDialog key={`mb-${session}`} open={req?.type === "monthlyBudget"} onOpenChange={onOpenChange} />
      <EventDialog key={`event-${session}`} open={req?.type === "event"} onOpenChange={onOpenChange} />
      <ResetDemoDialog open={req?.type === "reset"} onOpenChange={onOpenChange} />
    </DialogsContext.Provider>
  )
}
