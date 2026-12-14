import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export function WidgetSkeleton({ className, rows = 3 }: { className?: string; rows?: number }) {
  return (
    <div className={cn("flex flex-col gap-4 rounded-2xl border bg-card p-5", className)} aria-hidden>
      <Skeleton className="h-4 w-32" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  )
}
