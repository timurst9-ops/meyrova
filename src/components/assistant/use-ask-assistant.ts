"use client"

import { useCallback, useSyncExternalStore } from "react"
import { useI18n } from "@/i18n/use-i18n"
import { appStore, appendChatMessage, workspaceToken } from "@/lib/app-store"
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
      // Bound to the open workspace: a reply after a switch or reset is dropped.
      const token = workspaceToken()
      appendChatMessage("user", text, token)
      pending += 1
      emit()
      // Small delay so the exchange feels conversational.
      setTimeout(() => {
        const data = appStore.getSnapshot()
        if (data && workspaceToken() === token) {
          appendChatMessage("assistant", generateReply(text, data, new Date(), locale, t), token)
        }
        pending = Math.max(0, pending - 1)
        emit()
      }, 650 + Math.random() * 400)
    },
    [locale, t],
  )
}
