"use client"

import { createContext, useContext } from "react"
import type { WorkspaceInfo } from "@/lib/workspace/store"
import type { Account, EntryType, ExpenseCategory, Transaction } from "@/types"

export type DialogRequest =
  | { type: "task" }
  | { type: "transaction"; transactionType?: EntryType; transaction?: Transaction; accountId?: string }
  | { type: "transfer"; transaction?: Transaction; fromAccountId?: string }
  | { type: "account"; account?: Account }
  | { type: "accountDelete"; account: Account }
  | { type: "budget"; category?: ExpenseCategory }
  | { type: "monthlyBudget" }
  | { type: "event" }
  | { type: "reset" }
  | { type: "workspaceName"; workspace?: WorkspaceInfo }
  | { type: "workspaceDelete"; workspace: WorkspaceInfo }

export interface DialogsContextValue {
  openDialog: (request: DialogRequest) => void
}

export const DialogsContext = createContext<DialogsContextValue | null>(null)

export function useDialogs(): DialogsContextValue {
  const ctx = useContext(DialogsContext)
  if (!ctx) throw new Error("useDialogs must be used within DialogsProvider")
  return ctx
}

/** Opens a transaction for editing in the right dialog (transfer vs entry). */
export function editTransactionRequest(tx: Transaction): DialogRequest {
  return tx.type === "transfer" ? { type: "transfer", transaction: tx } : { type: "transaction", transaction: tx }
}
