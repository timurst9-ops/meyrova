"use client"

import { useCallback, useSyncExternalStore } from "react"
import { useI18n } from "@/i18n/use-i18n"
import { appStore, appendChatMessage, currentWorkspaceId } from "@/lib/app-store"
import { generateReply } from "@/lib/assistant"

/* Tiny in-memory flag for the "thinking…" indicator. */
let pending = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useAssistantPending(): boolean {
  return useSyncExternalStore(subscribe, () => pending > 0, () => false)
}

/** Sends a question to the local demo assistant and appends its reply. */
export function useAskAssistant() {
  const { t, locale } = useI18n()
  return useCallback(
    (text: string) => {
      const workspaceId = currentWorkspaceId()
      appendChatMessage("user", text, workspaceId)
      pending += 1
      emit()
      // Small delay so the exchange feels conversational.
      setTimeout(() => {
        const reply = generateReply(text, appStore.getSnapshot(), new Date(), locale, t)
        // Dropped if the demo was reset meanwhile (in this or another tab).
        appendChatMessage("assistant", reply, workspaceId)
        pending = Math.max(0, pending - 1)
        emit()
      }, 650 + Math.random() * 400)
    },
    [locale, t],
  )
}
