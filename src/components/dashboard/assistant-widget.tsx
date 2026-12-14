"use client"

import { ArrowUp, Sparkles } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, type FormEvent } from "react"
import { useAskAssistant } from "@/components/assistant/use-ask-assistant"
import { WidgetCard } from "@/components/common/widget-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useI18n } from "@/i18n/use-i18n"
import type { TranslationKey } from "@/i18n"

const SUGGESTIONS: TranslationKey[] = ["assistant.suggestions.today", "assistant.suggestions.spending", "assistant.suggestions.plan"]

export function AssistantWidget() {
  const { t } = useI18n()
  const router = useRouter()
  const ask = useAskAssistant()
  const [text, setText] = useState("")

  function submit(value: string) {
    if (!value.trim()) return
    ask(value.trim())
    setText("")
    router.push("/assistant")
  }

  return (
    <WidgetCard index={6} className="relative overflow-hidden" contentClassName="gap-4">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_70%_at_0%_0%,var(--glow),transparent_70%)]"
        aria-hidden
      />
      <div className="relative flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-chart-2 to-primary text-primary-foreground shadow-card">
          <Sparkles className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-medium">{t("assistant.cardTitle")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("assistant.cardBody")}</p>
        </div>
      </div>
      <form
        className="relative"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          submit(text)
        }}
      >
        <label htmlFor="assistant-quick" className="sr-only">
          {t("assistant.placeholder")}
        </label>
        <Input
          id="assistant-quick"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("assistant.placeholder")}
          className="h-11 rounded-xl bg-background/70 pr-12"
          autoComplete="off"
        />
        <Button
          type="submit"
          size="icon"
          disabled={!text.trim()}
          className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-lg"
          aria-label={t("assistant.send")}
        >
          <ArrowUp aria-hidden />
        </Button>
      </form>
      <div className="relative flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => submit(t(key))}
            className="rounded-full border bg-background/60 px-2.5 py-1 text-xs text-muted-foreground transition-colors outline-none hover:border-primary/40 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {t(key)}
          </button>
        ))}
      </div>
    </WidgetCard>
  )
}
