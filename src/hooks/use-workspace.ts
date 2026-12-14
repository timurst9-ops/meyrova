"use client"

import { useSyncExternalStore } from "react"
import { appStore } from "@/lib/app-store"
import type { WorkspaceMeta } from "@/lib/workspace/store"

/** Demo Workspace info for this tab, or null on the server / before hydration. */
export function useWorkspaceMeta(): WorkspaceMeta | null {
  return useSyncExternalStore(appStore.subscribe, appStore.getMeta, appStore.getServerMeta)
}
