"use client"

import { FlaskConical, RotateCcw } from "lucide-react"
import { useDialogs } from "@/components/providers/dialogs-context"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n/use-i18n"

/**
 * Always-visible demo notice. The app is a public demo: data is fictional,
 * lives only in this browser's localStorage, and can be reset at any time.
 */
export function DemoBanner() {
  const { t } = useI18n()
  const { openDialog } = useDialogs()
  return (
    <div role="region" aria-label={t("demo.badge")} className="border-b bg-primary/[0.06]">
      <div className="mx-auto flex w-full max-w-[1400px] items-center gap-3 px-4 py-1.5 sm:px-6 lg:px-8">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary/12 px-2 py-0.5 text-xs font-medium text-primary">
          <FlaskConical className="size-3.5" aria-hidden />
          {t("demo.badge")}
        </span>
        <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          <span className="hidden md:inline">{t("demo.banner")}</span>
          <span className="md:hidden">{t("demo.bannerShort")}</span>
        </p>
        <Button variant="ghost" size="sm" className="h-7 shrink-0 px-2 text-xs" onClick={() => openDialog({ type: "reset" })}>
          <RotateCcw aria-hidden />
          <span className="max-sm:sr-only">{t("demo.reset")}</span>
        </Button>
      </div>
    </div>
  )
}
