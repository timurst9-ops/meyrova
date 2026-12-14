"use client"

import { motion } from "framer-motion"
import type { LucideIcon } from "lucide-react"
import { useId, type ReactNode } from "react"
import { cn } from "@/lib/utils"

interface WidgetCardProps {
  title?: string
  icon?: LucideIcon
  action?: ReactNode
  className?: string
  contentClassName?: string
  children: ReactNode
  /** Stagger index for the entrance animation */
  index?: number
}

export function WidgetCard({
  title,
  icon: Icon,
  action,
  className,
  contentClassName,
  children,
  index = 0,
}: WidgetCardProps) {
  const id = useId()
  const headingId = title ? `${id}-title` : undefined
  return (
    <motion.section
      aria-labelledby={headingId}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.04, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "flex min-w-0 flex-col rounded-2xl border bg-card text-card-foreground shadow-card",
        className,
      )}
    >
      {title && (
        <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
          <div className="flex min-w-0 items-center gap-2">
            {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
            <h2 id={headingId} className="truncate text-sm font-medium tracking-tight">
              {title}
            </h2>
          </div>
          {action}
        </header>
      )}
      <div className={cn("flex min-h-0 flex-1 flex-col px-5 pb-5", !title && "pt-5", contentClassName)}>
        {children}
      </div>
    </motion.section>
  )
}
