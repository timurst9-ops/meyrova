"use client"

import { AnimatePresence, motion } from "framer-motion"
import { ArrowUp, Eraser, Info, Sparkles } from "lucide-react"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { useAskAssistant, useAssistantPending } from "@/components/assistant/use-ask-assistant"
import { PageHeader } from "@/components/common/page-header"
import { WidgetSkeleton } from "@/components/common/widget-skeleton"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useAppData } from "@/hooks/use-app-data"
import { useI18n } from "@/i18n/use-i18n"
import type { TranslationKey } from "@/i18n"
import { clearChat } from "@/lib/app-store"
import { formatTime } from "@/lib/format"
import { cn } from "@/lib/utils"

const SUGGESTIONS: TranslationKey[] = [
  "assistant.suggestions.today",
  "assistant.suggestions.spending",
  "assistant.suggestions.events",
  "assistant.suggestions.plan",
]

export function AssistantView() {
  const { t, locale } = useI18n()
  const data = useAppData()
  const pending = useAssistantPending()
  const ask = useAskAssistant()
  const [text, setText] = useState("")
  const endRef = useRef<HTMLDivElement>(null)
  const messages = data?.chat ?? []

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages.length, pending])

  function submit(value: string) {
    const trimmed = value.trim()
    if (!trimmed || pending) return
    ask(trimmed)
    setText("")
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        title={t("assistant.title")}
        description={t("assistant.subtitle")}
        actions={
          messages.length > 0 && (
            <Button variant="outline" size="lg" onClick={clearChat}>
              <Eraser aria-hidden />
              {t("assistant.clear")}
            </Button>
          )
        }
      />

      <div className="flex min-h-[60dvh] flex-col overflow-hidden rounded-2xl border bg-card shadow-card">
        <div className="flex items-center gap-2 border-b bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
          <Info className="size-3.5 shrink-0" aria-hidden />
          {t("assistant.demoNote")}
        </div>

        <div className="scrollbar-thin flex-1 overflow-y-auto p-4 sm:p-6" aria-live="polite">
          {!data ? (
            <WidgetSkeleton rows={3} className="border-0 p-0" />
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center">
              <div className="relative mb-4">
                <div className="absolute inset-0 rounded-full bg-primary/25 blur-2xl" aria-hidden />
                <span className="relative flex size-12 items-center justify-center rounded-2xl bg-linear-to-br from-chart-2 to-primary text-primary-foreground shadow-elevated">
                  <Sparkles className="size-6" aria-hidden />
                </span>
              </div>
              <p className="font-medium">{t("assistant.emptyTitle")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("assistant.emptyHint")}</p>
              <div className="mt-6 grid w-full max-w-lg gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => submit(t(key))}
                    className="rounded-xl border bg-background/50 px-3.5 py-3 text-left text-sm transition-colors outline-none hover:border-primary/40 hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {t(key)}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ul className="flex flex-col gap-4">
              <AnimatePresence initial={false}>
                {messages.map((m) => (
                  <motion.li
                    key={m.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={cn("flex gap-3", m.role === "user" && "flex-row-reverse")}
                  >
                    {m.role === "assistant" && (
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-chart-2 to-primary text-primary-foreground">
                        <Sparkles className="size-4" aria-hidden />
                      </span>
                    )}
                    <div className={cn("max-w-[85%]", m.role === "user" && "text-right")}>
                      <div
                        className={cn(
                          "inline-block rounded-2xl px-3.5 py-2.5 text-left text-sm leading-relaxed",
                          m.role === "user" ? "rounded-tr-md bg-primary text-primary-foreground" : "rounded-tl-md bg-muted",
                        )}
                      >
                        <span className="sr-only">{m.role === "user" ? t("assistant.you") : "MEYROVA"}: </span>
                        {m.text}
                      </div>
                      <p className="mt-1 px-1 text-[11px] text-muted-foreground">{formatTime(new Date(m.createdAt), locale)}</p>
                    </div>
                  </motion.li>
                ))}
                {pending && (
                  <motion.li key="pending" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-chart-2 to-primary text-primary-foreground">
                      <Sparkles className="size-4" aria-hidden />
                    </span>
                    <div className="flex items-center gap-1 rounded-2xl rounded-tl-md bg-muted px-4 py-3" aria-label={t("assistant.thinking")} role="status">
                      {[0, 1, 2].map((i) => (
                        <motion.span
                          key={i}
                          className="size-1.5 rounded-full bg-muted-foreground"
                          animate={{ opacity: [0.3, 1, 0.3] }}
                          transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
                        />
                      ))}
                    </div>
                  </motion.li>
                )}
              </AnimatePresence>
            </ul>
          )}
          <div ref={endRef} />
        </div>

        <form
          className="border-t p-3 sm:p-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            submit(text)
          }}
        >
          <div className="relative">
            <label htmlFor="assistant-input" className="sr-only">
              {t("assistant.placeholder")}
            </label>
            <Textarea
              id="assistant-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  submit(text)
                }
              }}
              placeholder={t("assistant.placeholder")}
              rows={1}
              className="max-h-40 min-h-12 resize-none rounded-xl py-3 pr-14"
            />
            <Button
              type="submit"
              size="icon-lg"
              disabled={!text.trim() || pending}
              className="absolute right-2 bottom-1.5 rounded-lg"
              aria-label={t("assistant.send")}
            >
              <ArrowUp aria-hidden />
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
