"use client"

import { Compass } from "lucide-react"
import Link from "next/link"
import { EmptyState } from "@/components/common/empty-state"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n/use-i18n"

export function NotFoundView() {
  const { t } = useI18n()
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <title>{`${t("common.notFoundTitle")} · MEYROVA`}</title>
      <EmptyState
        size="md"
        icon={Compass}
        title={t("common.notFoundTitle")}
        description={t("common.notFoundBody")}
        className="max-w-md border-solid bg-card"
        action={
          <Button asChild size="lg">
            <Link href="/">{t("common.backHome")}</Link>
          </Button>
        }
      />
    </main>
  )
}
