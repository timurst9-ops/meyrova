"use client"

import { useCallback, useEffect, useSyncExternalStore } from "react"
import { toast } from "sonner"
import { useI18n } from "@/i18n/use-i18n"
import { appStore, switchWorkspace } from "@/lib/app-store"
import type { WorkspaceMeta } from "@/lib/workspace/store"

/** Demo Workspace state of this tab, or null on the server / before hydration. */
export function useWorkspaceMeta(): WorkspaceMeta | null {
  return useSyncExternalStore(appStore.subscribe, appStore.getMeta, appStore.getServerMeta)
}

/** Shows store notices (rejected writes, workspace removed elsewhere …) as toasts. */
export function useWorkspaceNotices() {
  const { t } = useI18n()
  useEffect(
    () =>
      appStore.onNotice((notice) => {
        switch (notice.type) {
          case "rejected":
            toast.error(t("workspace.changeRejected"))
            break
          case "writeFailed":
            toast.error(t("workspace.writeFailed"))
            break
          case "repaired":
            toast.warning(t("workspace.repaired", { name: notice.name }))
            break
          case "removedElsewhere":
            toast.info(t("workspace.removedElsewhere", { name: notice.name, next: notice.next }))
            break
        }
      }),
    [t],
  )
}

/** Opens another workspace in this tab (other tabs keep theirs) and confirms it. */
export function useSwitchWorkspace() {
  const { t } = useI18n()
  return useCallback(
    async (id: string) => {
      const target = appStore.getMeta().workspaces.find((w) => w.id === id)
      if (!target || appStore.getMeta().current?.id === id) return
      if (await switchWorkspace(id)) toast.success(t("workspace.switched", { name: target.name }))
      else toast.error(t("workspace.writeFailed"))
    },
    [t],
  )
}
