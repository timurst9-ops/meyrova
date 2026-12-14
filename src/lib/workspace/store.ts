/**
 * Demo Workspace store — one document per browser profile, shared by tabs.
 *
 * Terms (kept deliberately separate):
 * - Browser profile: the localStorage scope. It identifies nobody.
 * - Tab: one running copy of the app (`tabId`, in memory only).
 * - Demo Workspace: the stored document (`workspaceId`). Reset creates a new one.
 * - User account: does not exist in the demo.
 *
 * Guarantees:
 * - Read paths (getSnapshot, storage events, resync) never write, except to
 *   re-apply this tab's own writes that another tab overwrote (see below).
 * - Every write is applied to the LATEST stored document, not to a stale copy
 *   held in memory, and bumps `revision`.
 * - Each write appends its id to `lineage`. If a stored document does not
 *   contain one of our recent write ids, a concurrent tab overwrote it, and the
 *   change is re-applied on top (rebase). Updaters are pure, so this is safe.
 * - Unknown newer schemas are never overwritten: the tab becomes read-only.
 * - Anything replaced destructively is first copied to a backup key.
 */

export const WORKSPACE_KEY = "meyrova:workspace"
export const LEGACY_KEY = "meyrova:data"
export const BACKUP_PREFIX = "meyrova:backup:"
export const ENVELOPE_SCHEMA = 1
const LINEAGE_SIZE = 64
const MAX_BACKUPS = 3

export type Origin = number | "seed" | "corrupted" | "restored"

export interface Envelope<T> {
  schema: number
  dataVersion: number
  workspaceId: string
  revision: number
  updatedAt: string
  writerTabId: string
  lineage: string[]
  origin: Origin
  data: T
}

export type WorkspaceStatus = "ready" | "readonly"

export interface WorkspaceMeta {
  workspaceId: string
  revision: number
  status: WorkspaceStatus
  tabId: string
}

export interface BackupInfo {
  key: string
  createdAt: string
  reason: string
  size: number
}

export interface WorkspaceStoreOptions<T> {
  dataVersion: number
  createSeed: () => T
  /** Validate data of `fromVersion` and upgrade it to `dataVersion`; null when invalid. */
  migrate: (data: unknown, fromVersion: number) => T | null
  /** Convert a pre-workspace document (legacy key) into current data. */
  importLegacy: (raw: unknown) => { data: T; fromVersion: number } | null
  storage?: () => Storage | null
  newId?: () => string
  now?: () => Date
}

export interface WorkspaceStore<T> {
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => T
  getServerSnapshot: () => null
  getMeta: () => WorkspaceMeta
  getServerMeta: () => null
  /**
   * Apply a pure updater to the latest document. Returns false when nothing
   * was written: read-only tab, or `workspaceId` no longer matches (reset).
   * Errors thrown by the updater propagate to the caller.
   */
  set: (updater: (prev: T) => T, options?: { workspaceId?: string }) => boolean
  /** Replace the document with a new workspace (demo reset). */
  reset: (data: T) => void
  /** Re-read storage now (missed events, bfcache restore, tab focus). */
  sync: () => void
  listBackups: () => BackupInfo[]
  restoreBackup: (key: string) => boolean
}

type Updater<T> = (prev: T) => T
interface PendingWrite<T> {
  writeId: string
  workspaceId: string
  updaters: Updater<T>[]
}

type Decoded<T> =
  | { kind: "ok"; env: Envelope<T>; upgraded: boolean }
  | { kind: "newer" }
  | { kind: "corrupted" }

function defaultStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage
  } catch {
    return null
  }
}

function defaultId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

function isEnvelopeShape(v: unknown): v is Envelope<unknown> {
  if (!v || typeof v !== "object") return false
  const e = v as Partial<Envelope<unknown>>
  return (
    typeof e.schema === "number" &&
    typeof e.dataVersion === "number" &&
    typeof e.workspaceId === "string" &&
    typeof e.revision === "number" &&
    Array.isArray(e.lineage) &&
    e.data !== undefined
  )
}

export function createWorkspaceStore<T>(options: WorkspaceStoreOptions<T>): WorkspaceStore<T> {
  const { dataVersion, createSeed, migrate, importLegacy } = options
  const getStorage = options.storage ?? defaultStorage
  const newId = options.newId ?? defaultId
  const now = options.now ?? (() => new Date())
  const tabId = newId()

  let current: Envelope<T> | null = null
  let lastRaw: string | null = null
  let status: WorkspaceStatus = "ready"
  let pending: PendingWrite<T>[] = []
  let meta: WorkspaceMeta | null = null
  const listeners = new Set<() => void>()

  /* ----------------------------- storage io ----------------------------- */

  function get(key: string): string | null {
    try {
      return getStorage()?.getItem(key) ?? null
    } catch {
      return null
    }
  }

  function put(key: string, value: string): boolean {
    try {
      const s = getStorage()
      if (!s) return false
      s.setItem(key, value)
      return true
    } catch {
      // Quota exceeded or storage disabled — keep working in memory.
      return false
    }
  }

  function backupKeys(): string[] {
    const s = getStorage()
    if (!s) return []
    const keys: string[] = []
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i)
      if (k?.startsWith(BACKUP_PREFIX)) keys.push(k)
    }
    return keys.sort()
  }

  function backup(raw: string, reason: string) {
    const keys = backupKeys()
    if (keys.some((k) => get(k) === raw)) return // already backed up
    const stamp = now().toISOString()
    put(`${BACKUP_PREFIX}${stamp}:${reason}`, raw)
    const all = backupKeys()
    const s = getStorage()
    for (const k of all.slice(0, Math.max(0, all.length - MAX_BACKUPS))) s?.removeItem(k)
  }

  /* ------------------------------ envelopes ----------------------------- */

  function envelope(data: T, origin: Origin, base?: Envelope<T>, writeId = newId()): Envelope<T> {
    return {
      schema: ENVELOPE_SCHEMA,
      dataVersion,
      workspaceId: base?.workspaceId ?? newId(),
      revision: (base?.revision ?? 0) + 1,
      updatedAt: now().toISOString(),
      writerTabId: tabId,
      lineage: [...(base?.lineage ?? []), writeId].slice(-LINEAGE_SIZE),
      origin: base?.origin ?? origin,
      data,
    }
  }

  function decode(raw: string): Decoded<T> {
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return { kind: "corrupted" }
    }
    if (!isEnvelopeShape(parsed)) return { kind: "corrupted" }
    if (parsed.schema > ENVELOPE_SCHEMA || parsed.dataVersion > dataVersion) return { kind: "newer" }
    const data = migrate(parsed.data, parsed.dataVersion)
    if (data === null) return { kind: "corrupted" }
    const upgraded = parsed.dataVersion !== dataVersion
    return { kind: "ok", env: { ...(parsed as Envelope<unknown>), dataVersion, data } as Envelope<T>, upgraded }
  }

  function writeEnvelope(env: Envelope<T>) {
    const raw = JSON.stringify(env)
    put(WORKSPACE_KEY, raw)
    current = env
    lastRaw = raw
    refreshMeta()
  }

  function adopt(env: Envelope<T>, raw: string) {
    current = env
    lastRaw = raw
    refreshMeta()
  }

  function refreshMeta() {
    if (!current) return
    if (
      meta &&
      meta.workspaceId === current.workspaceId &&
      meta.revision === current.revision &&
      meta.status === status
    ) {
      return
    }
    meta = { workspaceId: current.workspaceId, revision: current.revision, status, tabId }
  }

  /* ------------------------------ bootstrap ----------------------------- */

  function bootstrap() {
    const raw = get(WORKSPACE_KEY)
    if (raw) {
      const decoded = decode(raw)
      if (decoded.kind === "ok") {
        if (decoded.upgraded) {
          backup(raw, `v${JSON.parse(raw).dataVersion}`)
          writeEnvelope({ ...decoded.env, revision: decoded.env.revision + 1, updatedAt: now().toISOString() })
        } else {
          adopt(decoded.env, raw)
        }
        return
      }
      if (decoded.kind === "newer") {
        // A newer app version owns the data: show a placeholder, never write.
        status = "readonly"
        current = envelope(createSeed(), "seed")
        lastRaw = raw
        refreshMeta()
        return
      }
      backup(raw, "corrupted")
    }

    // No usable workspace yet: one-time import of the legacy document.
    let env: Envelope<T>
    const legacyRaw = get(LEGACY_KEY)
    if (legacyRaw) {
      backup(legacyRaw, "legacy")
      let imported: { data: T; fromVersion: number } | null = null
      try {
        imported = importLegacy(JSON.parse(legacyRaw))
      } catch {
        imported = null
      }
      env = imported ? envelope(imported.data, imported.fromVersion) : envelope(createSeed(), "corrupted")
    } else {
      env = envelope(createSeed(), raw ? "corrupted" : "seed")
    }

    // Another tab may have created the workspace in the meantime: theirs wins.
    const again = get(WORKSPACE_KEY)
    if (again && again !== raw) {
      const decoded = decode(again)
      if (decoded.kind === "ok") {
        adopt(decoded.env, again)
        return
      }
    }
    writeEnvelope(env)
  }

  function ensureLoaded(): Envelope<T> {
    if (!current) bootstrap()
    return current!
  }

  /* ------------------------------- writes ------------------------------- */

  /** Applies updaters in order; updaters that now fail (e.g. a transfer that
   *  is no longer affordable after a concurrent change) are dropped. */
  function applyAll(data: T, updaters: Updater<T>[]): { data: T; applied: Updater<T>[] } {
    let next = data
    const applied: Updater<T>[] = []
    for (const u of updaters) {
      try {
        next = u(next)
        applied.push(u)
      } catch {
        // Dropped during rebase — the original call already reported success
        // or failure to the user at the time it ran.
      }
    }
    return { data: next, applied }
  }

  function commit(base: Envelope<T>, data: T, updaters: Updater<T>[]) {
    const writeId = newId()
    writeEnvelope(envelope(data, base.origin, base, writeId))
    pending.push({ writeId, workspaceId: base.workspaceId, updaters })
    // Older pending writes are superseded: this write already contains them.
    if (pending.length > LINEAGE_SIZE) pending = pending.slice(-LINEAGE_SIZE)
  }

  /** Our writes that `env` does not contain (overwritten by a concurrent tab). */
  function takeLost(env: Envelope<T>): Updater<T>[] {
    const lost = pending
      .filter((p) => p.workspaceId === env.workspaceId && !env.lineage.includes(p.writeId))
      .flatMap((p) => p.updaters)
    pending = []
    return lost
  }

  /** Latest valid document from storage, or null when this tab must not write. */
  function readLatest(): Envelope<T> | null {
    const raw = get(WORKSPACE_KEY)
    if (raw === null) return current
    if (raw === lastRaw) return current
    const decoded = decode(raw)
    if (decoded.kind === "newer") {
      status = "readonly"
      lastRaw = raw
      refreshMeta()
      return null
    }
    if (decoded.kind === "corrupted") {
      backup(raw, "corrupted")
      return current
    }
    return decoded.env
  }

  function set(updater: Updater<T>, opts?: { workspaceId?: string }): boolean {
    ensureLoaded()
    if (status === "readonly") return false
    const base = readLatest()
    if (!base) {
      emit()
      return false
    }
    if (opts?.workspaceId && opts.workspaceId !== base.workspaceId) {
      // Delayed action (undo, assistant reply) from a workspace that was reset.
      if (base !== current) {
        adopt(base, get(WORKSPACE_KEY) ?? lastRaw ?? "")
        emit()
      }
      return false
    }
    const lost = takeLost(base)
    const rebased = applyAll(base.data, lost)
    let next: T
    try {
      next = updater(rebased.data)
    } catch (error) {
      if (rebased.applied.length > 0 || base !== current) {
        if (rebased.applied.length > 0) commit(base, rebased.data, rebased.applied)
        else adopt(base, get(WORKSPACE_KEY) ?? "")
        emit()
      }
      throw error
    }
    commit(base, next, [...rebased.applied, updater])
    emit()
    return true
  }

  function reset(data: T) {
    ensureLoaded()
    if (status === "readonly") return
    pending = []
    writeEnvelope(envelope(data, "seed"))
    emit()
  }

  /* -------------------------------- sync -------------------------------- */

  function sync() {
    if (!current) return // not loaded yet; the first read will bootstrap
    const raw = get(WORKSPACE_KEY)
    if (raw === lastRaw) return
    if (raw === null) {
      // Storage cleared (devtools, other tab): start a fresh workspace.
      current = null
      pending = []
      status = "ready"
      bootstrap()
      emit()
      return
    }
    const decoded = decode(raw)
    if (decoded.kind === "newer") {
      status = "readonly"
      lastRaw = raw
      refreshMeta()
      emit()
      return
    }
    if (decoded.kind === "corrupted") {
      // Someone wrote garbage: keep our copy rather than wiping the workspace.
      backup(raw, "corrupted")
      if (status === "ready" && current) writeEnvelope(envelope(current.data, current.origin, current))
      emit()
      return
    }
    status = "ready"
    const lost = takeLost(decoded.env)
    if (lost.length > 0) {
      const rebased = applyAll(decoded.env.data, lost)
      if (rebased.applied.length > 0) commit(decoded.env, rebased.data, rebased.applied)
      else adopt(decoded.env, raw)
    } else {
      adopt(decoded.env, raw)
    }
    emit()
  }

  function emit() {
    listeners.forEach((l) => l())
  }

  function onStorage(event: StorageEvent) {
    if (event.key === WORKSPACE_KEY || event.key === null) sync()
  }
  function onPageShow(event: PageTransitionEvent) {
    if (event.persisted) sync()
  }
  function onVisibility() {
    if (document.visibilityState === "visible") sync()
  }

  /* ------------------------------- backups ------------------------------ */

  function listBackups(): BackupInfo[] {
    return backupKeys()
      .map((key) => {
        const rest = key.slice(BACKUP_PREFIX.length)
        const cut = rest.lastIndexOf(":")
        return { key, createdAt: rest.slice(0, cut), reason: rest.slice(cut + 1), size: get(key)?.length ?? 0 }
      })
      .reverse()
  }

  function restoreBackup(key: string): boolean {
    const raw = get(key)
    if (!raw || status === "readonly") return false
    let data: T | null = null
    const decoded = decode(raw)
    if (decoded.kind === "ok") data = decoded.env.data
    else {
      try {
        data = importLegacy(JSON.parse(raw))?.data ?? null
      } catch {
        data = null
      }
    }
    if (data === null) return false
    ensureLoaded()
    if (lastRaw) backup(lastRaw, "before-restore")
    pending = []
    writeEnvelope(envelope(data, "restored"))
    emit()
    return true
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1 && typeof window !== "undefined") {
        window.addEventListener("storage", onStorage)
        window.addEventListener("pageshow", onPageShow)
        document.addEventListener("visibilitychange", onVisibility)
        // Catch changes made between the first render and this subscription.
        queueMicrotask(sync)
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0 && typeof window !== "undefined") {
          window.removeEventListener("storage", onStorage)
          window.removeEventListener("pageshow", onPageShow)
          document.removeEventListener("visibilitychange", onVisibility)
        }
      }
    },
    getSnapshot: () => ensureLoaded().data,
    getServerSnapshot: () => null,
    getMeta() {
      ensureLoaded()
      return meta!
    },
    getServerMeta: () => null,
    set,
    reset,
    sync,
    listBackups,
    restoreBackup,
  }
}
