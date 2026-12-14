"use client"

import type { CSSProperties, ReactNode } from "react"
import { useElementSize } from "@/hooks/use-element-size"
import { cn } from "@/lib/utils"

/**
 * Sized container for Recharts. Renders the chart only once it has a real
 * size, avoiding zero-size warnings (e.g. while a route is hidden).
 * Give it a height via `height` or a className.
 */
export function ChartBox({
  className,
  height,
  children,
}: {
  className?: string
  height?: number
  children: (size: { width: number; height: number }) => ReactNode
}) {
  const [ref, size] = useElementSize<HTMLDivElement>()
  const style: CSSProperties | undefined = height ? { height } : undefined
  return (
    <div ref={ref} style={style} className={cn("w-full min-w-0", className)}>
      {size.width > 0 && size.height > 0 ? children(size) : null}
    </div>
  )
}
