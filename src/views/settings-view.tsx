"use client"

import { Database, Palette, RotateCcw, UserRound } from "lucide-react"
import { useTheme } from "next-themes"
import { useState, type FormEvent } from "react"
import { toast } from "sonner"
import { FormField, controlClass } from "@/components/common/form-field"
import { PageHeader } from "@/components/common/page-header"
import { SegmentedControl } from "@/components/common/segmented-control"
import { WidgetCard } from "@/components/common/widget-card"
import { WidgetSkeleton } from "@/components/common/widget-skeleton"
import { THEME_OPTIONS } from "@/components/layout/theme-switcher"
import { useDialogs } from "@/components/providers/dialogs-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAppData } from "@/hooks/use-app-data"
import { LOCALES, LOCALE_META } from "@/i18n"
import { useI18n } from "@/i18n/use-i18n"
import { updateProfile } from "@/lib/app-store"
import { formatNumber } from "@/lib/format"
import type { Profile } from "@/types"

function ProfileForm({ profile }: { profile: Profile }) {
  const { t, locale } = useI18n()
  const [name, setName] = useState(profile.name)
  const [email, setEmail] = useState(profile.email)
  const [budget, setBudget] = useState(profile.monthlyBudget)
  const [error, setError] = useState<string>()
  const dirty = name !== profile.name || email !== profile.email || budget !== profile.monthlyBudget

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError(t("settings.nameRequired"))
      return
    }
    updateProfile({ name: name.trim(), email: email.trim(), monthlyBudget: budget })
    toast.success(t("settings.saved"))
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="profile-name" label={t("settings.name")} error={error}>
          <Input
            id="profile-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError(undefined)
            }}
            aria-invalid={!!error}
            className={controlClass}
            maxLength={60}
            autoComplete="name"
          />
        </FormField>
        <FormField id="profile-email" label={t("settings.email")}>
          <Input
            id="profile-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={controlClass}
            autoComplete="email"
          />
        </FormField>
      </div>
      <FormField id="profile-budget" label={t("settings.budget")}>
        <div className="relative sm:max-w-xs">
          <Input
            id="profile-budget"
            inputMode="numeric"
            value={budget ? formatNumber(budget, locale) : ""}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 12)
              setBudget(digits ? Number(digits) : 0)
            }}
            className={`${controlClass} pr-14 tabular-nums`}
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
            {t("finance.currency")}
          </span>
        </div>
      </FormField>
      <div>
        <Button type="submit" size="lg" disabled={!dirty}>
          {t("settings.save")}
        </Button>
      </div>
    </form>
  )
}

export function SettingsView() {
  const { t, locale, setLocale } = useI18n()
  const { theme, setTheme } = useTheme()
  const { openDialog } = useDialogs()
  const data = useAppData()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader title={t("settings.title")} description={t("settings.subtitle")} />

      <WidgetCard title={t("settings.profile")} icon={UserRound} index={0}>
        <p className="-mt-1 mb-4 text-sm text-muted-foreground">{t("settings.profileHint")}</p>
        {data ? (
          // Remount when the stored profile changes (e.g. after a demo reset).
          <ProfileForm key={JSON.stringify(data.profile)} profile={data.profile} />
        ) : (
          <WidgetSkeleton rows={2} className="border-0 p-0" />
        )}
      </WidgetCard>

      <WidgetCard title={t("settings.appearance")} icon={Palette} index={1}>
        <div className="grid gap-5">
          <div className="grid gap-2">
            <p className="text-xs font-medium text-muted-foreground" id="theme-label">{t("settings.themeLabel")}</p>
            <SegmentedControl
              label={t("settings.themeLabel")}
              value={(theme ?? "dark") as "light" | "dark" | "system"}
              onChange={setTheme}
              options={THEME_OPTIONS.map((o) => ({ value: o.value, label: t(o.label) }))}
              className="sm:max-w-md"
            />
          </div>
          <div className="grid gap-2">
            <p className="text-xs font-medium text-muted-foreground">{t("settings.languageLabel")}</p>
            <SegmentedControl
              label={t("settings.languageLabel")}
              value={locale}
              onChange={setLocale}
              options={LOCALES.map((code) => ({ value: code, label: LOCALE_META[code].label }))}
              className="sm:max-w-md"
            />
          </div>
        </div>
      </WidgetCard>

      <WidgetCard title={t("settings.data")} icon={Database} index={2}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{t("settings.dataHint")}</p>
          <Button variant="outline" size="lg" className="shrink-0" onClick={() => openDialog({ type: "reset" })}>
            <RotateCcw aria-hidden />
            {t("profile.resetDemo")}
          </Button>
        </div>
      </WidgetCard>
    </div>
  )
}
