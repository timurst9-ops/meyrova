"use client"

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react"
import { EventDialog } from "@/components/events/event-dialog"
import { TransactionDialog } from "@/components/finance/transaction-dialog"
import { ResetDemoDialog } from "@/components/layout/reset-demo-dialog"
import { TaskDialog } from "@/components/tasks/task-dialog"
import type { TransactionType } from "@/types"

type DialogRequest =
  | { type: "task" }
  | { type: "transaction"; transactionType?: TransactionType }
  | { type: "event" }
  | { type: "reset" }

interface DialogsContextValue {
  openDialog: (request: DialogRequest) => void
}

const DialogsContext = createContext<DialogsContextValue | null>(null)

/** Hosts the app-wide create dialogs so any button can open them. */
export function DialogsProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<DialogRequest | null>(null)
  // Bumped on every open so each dialog mounts with a fresh form.
  const [session, setSession] = useState(0)

  const openDialog = useCallback((request: DialogRequest) => {
    setSession((s) => s + 1)
    setActive(request)
  }, [])

  const onOpenChange = useCallback((open: boolean) => {
    if (!open) setActive(null)
  }, [])

  const value = useMemo(() => ({ openDialog }), [openDialog])

  return (
    <DialogsContext.Provider value={value}>
      {children}
      <TaskDialog key={`task-${session}`} open={active?.type === "task"} onOpenChange={onOpenChange} />
      <TransactionDialog
        key={`tx-${session}`}
        open={active?.type === "transaction"}
        onOpenChange={onOpenChange}
        defaultType={active?.type === "transaction" ? (active.transactionType ?? "expense") : "expense"}
      />
      <EventDialog key={`event-${session}`} open={active?.type === "event"} onOpenChange={onOpenChange} />
      <ResetDemoDialog open={active?.type === "reset"} onOpenChange={onOpenChange} />
    </DialogsContext.Provider>
  )
}

export function useDialogs(): DialogsContextValue {
  const ctx = useContext(DialogsContext)
  if (!ctx) throw new Error("useDialogs must be used within DialogsProvider")
  return ctx
}
