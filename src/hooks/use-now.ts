"use client"

import { useSyncExternalStore } from "react"

/**
 * Current time, refreshed every minute. Returns null on the server so that
 * date-dependent UI renders only on the client (safe for prerendering).
 */
let now: Date | null = null
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!timer) {
    timer = setInterval(() => {
      now = new Date()
      listeners.forEach((l) => l())
    }, 60_000)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && timer) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

function getSnapshot() {
  if (!now) now = new Date()
  return now
}

export function useNow(): Date | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null)
}
