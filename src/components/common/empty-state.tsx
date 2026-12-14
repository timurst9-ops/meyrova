import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
  size?: "sm" | "md"
}

export function EmptyState({ icon: Icon, title, description, action, className, size = "sm" }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed text-center",
        size === "sm" ? "gap-2 px-4 py-8" : "gap-3 px-6 py-16",
        className,
      )}
    >
      <div className="relative mb-1">
        <div className="absolute inset-0 rounded-full bg-primary/15 blur-xl" aria-hidden />
        <div className="relative flex size-11 items-center justify-center rounded-xl border bg-card shadow-card">
          <Icon className="size-5 text-primary" aria-hidden />
        </div>
      </div>
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="max-w-xs text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
