"use client"

import { motion } from "framer-motion"
import { Flag, ListPlus, Mountain, Repeat, Target } from "lucide-react"
import Link from "next/link"
import { PageHeader } from "@/components/common/page-header"
import { useDialogs } from "@/components/providers/dialogs-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n/use-i18n"

const PREVIEW = [
  { icon: Mountain, width: "72%" },
  { icon: Repeat, width: "45%" },
  { icon: Flag, width: "88%" },
]

export function GoalsView() {
  const { t } = useI18n()
  const { openDialog } = useDialogs()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader title={t("goals.title")} description={t("goals.subtitle")} />
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="bg-glow relative overflow-hidden rounded-2xl border bg-card p-6 shadow-card sm:p-10"
      >
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <div className="relative mb-6">
            <div className="absolute inset-0 rounded-full bg-primary/20 blur-2xl" aria-hidden />
            <div className="relative flex size-14 items-center justify-center rounded-2xl bg-linear-to-br from-chart-2 to-primary text-primary-foreground shadow-elevated">
              <Target className="size-7" aria-hidden />
            </div>
          </div>
          <Badge variant="secondary" className="mb-3">{t("goals.phase")}</Badge>
          <h2 className="text-xl font-semibold tracking-tight text-balance">{t("goals.placeholderTitle")}</h2>
          <p className="mt-2 text-sm text-muted-foreground text-pretty">{t("goals.placeholderBody")}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button size="lg" onClick={() => openDialog({ type: "task" })}>
              <ListPlus aria-hidden />
              {t("goals.placeholderCta")}
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/tasks">{t("goals.placeholderSecondary")}</Link>
            </Button>
          </div>
        </div>

        <div className="mx-auto mt-10 grid max-w-md gap-2.5" aria-hidden>
          {PREVIEW.map(({ icon: Icon, width }, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.08 }}
              className="flex items-center gap-3 rounded-xl border bg-background/50 p-3"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Icon className="size-4" />
              </span>
              <div className="flex-1">
                <div className="h-2 w-2/5 rounded-full bg-muted" />
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                  <motion.div
                    className="h-full rounded-full bg-primary/60"
                    initial={{ width: 0 }}
                    animate={{ width }}
                    transition={{ delay: 0.4 + i * 0.1, duration: 0.8 }}
                  />
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.section>
    </div>
  )
}
