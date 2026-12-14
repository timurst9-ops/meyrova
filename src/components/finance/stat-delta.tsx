import { TrendingDown, TrendingUp } from "lucide-react"
import { cn } from "@/lib/utils"

/** Percent change badge. `goodWhenUp` flips the colour logic (e.g. for expenses). */
export function StatDelta({ value, goodWhenUp, label }: { value: number | null; goodWhenUp: boolean; label: string }) {
  if (value === null) return null
  const up = value >= 0
  const good = up === goodWhenUp
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 font-medium tabular-nums",
          good ? "bg-success/12 text-success" : "bg-destructive/10 text-destructive",
        )}
      >
        <Icon className="size-3" aria-hidden />
        {up ? "+" : "−"}
        {Math.abs(value)}%
      </span>
      {label}
    </span>
  )
}
