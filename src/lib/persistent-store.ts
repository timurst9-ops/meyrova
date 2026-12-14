/**
 * Minimal localStorage-backed store designed for useSyncExternalStore.
 * The server snapshot is always `null`, so components render a loading
 * state during SSR/prerender and switch to persisted data after hydration
 * without hydration mismatches.
 */
export interface PersistentStore<T> {
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => T
  getServerSnapshot: () => null
  set: (updater: (prev: T) => T) => void
  replace: (next: T) => void
}

export function createPersistentStore<T>(options: {
  key: string
  createInitial: () => T
  /** Return the parsed value if valid, otherwise null to re-seed. */
  parse: (raw: unknown) => T | null
}): PersistentStore<T> {
  const { key, createInitial, parse } = options
  let state: T | undefined
  const listeners = new Set<() => void>()

  function write(value: T) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Storage may be full or unavailable (private mode) — keep in memory.
    }
  }

  function read(): T {
    try {
      const raw = window.localStorage.getItem(key)
      if (raw) {
        const parsed = parse(JSON.parse(raw))
        if (parsed !== null) {
          // Persist migrations (parse may upgrade an older shape).
          const serialized = JSON.stringify(parsed)
          if (serialized !== raw) window.localStorage.setItem(key, serialized)
          return parsed
        }
      }
    } catch {
      // Corrupted JSON — fall through to a fresh seed.
    }
    const initial = createInitial()
    write(initial)
    return initial
  }

  function emit() {
    listeners.forEach((listener) => listener())
  }

  function onStorage(event: StorageEvent) {
    if (event.key !== key) return
    state = read()
    emit()
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1) window.addEventListener("storage", onStorage)
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) window.removeEventListener("storage", onStorage)
      }
    },
    getSnapshot() {
      if (state === undefined) state = read()
      return state
    },
    getServerSnapshot() {
      return null
    },
    set(updater) {
      const prev = state === undefined ? read() : state
      state = updater(prev)
      write(state)
      emit()
    },
    replace(next) {
      state = next
      write(next)
      emit()
    },
  }
}
