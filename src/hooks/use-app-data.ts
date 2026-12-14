"use client"

import { useSyncExternalStore } from "react"
import { appStore } from "@/lib/app-store"
import type { AppData } from "@/types"

/** Persisted app data, or null while rendering on the server / before hydration. */
export function useAppData(): AppData | null {
  return useSyncExternalStore(appStore.subscribe, appStore.getSnapshot, appStore.getServerSnapshot)
}
