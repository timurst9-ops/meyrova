import { format, parse } from "date-fns"

/** yyyy-MM-dd key in local time */
export function toDateKey(date: Date): string {
  return format(date, "yyyy-MM-dd")
}

export function fromDateKey(key: string): Date {
  return parse(key, "yyyy-MM-dd", new Date())
}

/** Combines a yyyy-MM-dd key and an optional HH:mm time into a Date. */
export function combineDateTime(dateKey: string, time?: string): Date {
  const date = fromDateKey(dateKey)
  if (time) {
    const [h, m] = time.split(":").map(Number)
    date.setHours(h || 0, m || 0, 0, 0)
  }
  return date
}

export function toTimeValue(date: Date): string {
  return format(date, "HH:mm")
}
