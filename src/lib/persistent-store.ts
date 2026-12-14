/**
 * Minimal localStorage-backed store for small settings (the UI language).
 * Reads never write: the default is kept in memory until the user changes it.
 * App data uses the Demo Workspace store (lib/workspace/store.ts) instead.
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
        if (parsed !== null) return parsed
      }
    } catch {
      // Corrupted JSON or storage unavailable — fall back to the default.
    }
    return createInitial()
  }

  function emit() {
    listeners.forEach((listener) => listener())
  }

  function onStorage(event: StorageEvent) {
    if (event.key !== key && event.key !== null) return
    resync()
  }

  /** Picks up changes made by other tabs while no listener was attached. */
  function resync() {
    if (state === undefined) return
    const next = read()
    if (JSON.stringify(next) === JSON.stringify(state)) return
    state = next
    emit()
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1) {
        window.addEventListener("storage", onStorage)
        queueMicrotask(resync)
      }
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
