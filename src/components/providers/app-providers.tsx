"use client"

import { MotionConfig } from "framer-motion"
import { ThemeProvider } from "next-themes"
import type { ReactNode } from "react"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useWorkspaceNotices } from "@/hooks/use-workspace"
import { useHtmlLang } from "@/i18n/use-i18n"
import { DialogsProvider } from "./dialogs-provider"

function HtmlLangSync() {
  useHtmlLang()
  useWorkspaceNotices()
  return null
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
      storageKey="meyrova:theme"
    >
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={300}>
          <DialogsProvider>
            <HtmlLangSync />
            {children}
          </DialogsProvider>
          <Toaster position="bottom-right" richColors={false} closeButton />
        </TooltipProvider>
      </MotionConfig>
    </ThemeProvider>
  )
}
