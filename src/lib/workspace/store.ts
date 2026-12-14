/**
 * Demo Workspace store (client side, for useSyncExternalStore).
 *
 * - Source of truth: the repository (IndexedDB). Every write is a
 *   read-modify-write inside one transaction, applied to the latest stored
 *   data, so concurrent tabs never overwrite each other with stale copies.
 * - The UI sees the stored data plus this tab's not-yet-committed changes
 *   (optimistic). When a change cannot be applied to the latest data (e.g.
 *   another tab spent the money first) it is rolled back and reported.
 * - BroadcastChannel only tells other tabs "workspace X reached revision N";
 *   they then re-read from the repository. Tabs also re-read when they
 *   become visible again (covers missed messages and bfcache).
 * - Each tab chooses its workspace (sessionStorage); a new tab starts with
 *   the one used last. Switching in one tab never switches another.
 * - While a workspace loads, the snapshot is null (skeletons): data of a
 *   different workspace is never shown, not even for a frame.
 */
import { StorageVersionError, type IdbHooks } from "./idb-repo"
import { toInfo, type BackupInfo, type BackupRecord, type WorkspaceInfo, type WorkspaceRecord, type WorkspaceRepo } from "./types"

export type { BackupInfo, WorkspaceInfo } from "./types"

export type WorkspaceStatus = "loading" | "ready" | "readonly" | "error"
/** newerVersion / versionChange: a newer app owns the data; notPersistent: IndexedDB unavailable. */
export type WorkspaceIssue = "newerVersion" | "versionChange" | "notPersistent" | "failed" | null

export interface CurrentWorkspace {
  id: string
  name: string
  revision: number
  /** id + epoch: actions created for one state of the workspace carry it. */
  token: string
}

export interface WorkspaceMeta {
  status: WorkspaceStatus
  issue: WorkspaceIssue
  current: CurrentWorkspace | null
  workspaces: WorkspaceInfo[]
}

export type WorkspaceNotice =
  | { type: "rejected" }
  | { type: "writeFailed" }
  | { type: "repaired"; name: string }
  | { type: "removedElsewhere"; name: string; next: string }

/** Which workspace a tab shows. */
export interface WorkspaceSelection {
  get(): string | null
  /** `chosen`: an explicit choice (switch/create) — new tabs will start with it. */
  set(id: string, chosen: boolean): void
}

export type ChannelMessage =
  | { type: "changed"; id: string; revision: number }
  | { type: "list" }
  | { type: "removed"; id: string }

export interface WorkspaceChannel {
  post(message: ChannelMessage): void
  listen(handler: (message: ChannelMessage) => void): void
}

export interface LegacyImport<T> {
  data: T
  fromVersion: number
  raw: unknown
  source: string
}

export interface WorkspaceStoreOptions<T> {
  dataVersion: number
  openRepo: (hooks: IdbHooks) => Promise<WorkspaceRepo>
  /** Used when openRepo fails for reasons other than a newer version. */
  fallbackRepo?: () => WorkspaceRepo
  createSeed: () => T
  /** Validates data stored as `fromVersion` and upgrades it; null = unusable. */
  migrate: (data: unknown, fromVersion: number) => T | null
  /** Data of the pre-workspace app version, imported into the first workspace. */
  importLegacy?: () => LegacyImport<T> | null
  defaultName: (n: number) => string
  selection?: WorkspaceSelection
  channel?: () => WorkspaceChannel | null
  newId?: () => string
  now?: () => string
  keepBackups?: number
  /** Attach visibility/pageshow listeners (default true in a browser). */
  attachWindowListeners?: boolean
}

export interface WorkspaceStore<T> {
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => T | null
  getServerSnapshot: () => null
  getMeta: () => WorkspaceMeta
  getServerMeta: () => null
  /** Applies a change; throws if the updater throws on the current view. */
  set: (updater: (data: T) => T, options?: { token?: string }) => boolean
  reset: (data: T) => Promise<boolean>
  create: (name?: string) => Promise<WorkspaceInfo | null>
  switchTo: (id: string) => Promise<boolean>
  remove: (id: string) => Promise<boolean>
  rename: (id: string, name: string) => Promise<boolean>
  listBackups: () => Promise<BackupInfo[]>
  restoreBackup: (key: string) => Promise<boolean>
  onNotice: (listener: (notice: WorkspaceNotice) => void) => () => void
  /** Starts loading (also done by the first subscribe). */
  start: () => Promise<void>
  /** Resolves when loading and all writes started so far have settled. */
  idle: () => Promise<void>
}

interface Pending<T> {
  updater: (data: T) => T
  /** Revision this change was committed as (0 = not yet). */
  committed: number
}

const tokenOf = (r: { id: string; epoch: string }) => `${r.id}:${r.epoch}`

function defaultNewId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export const SESSION_WORKSPACE_KEY = "meyrova:session-workspace"
export const LAST_WORKSPACE_KEY = "meyrova:last-workspace"

/** Per-tab choice (sessionStorage); new tabs start from the last used one. */
export const browserSelection: WorkspaceSelection = {
  get() {
    try {
      return sessionStorage.getItem(SESSION_WORKSPACE_KEY) ?? localStorage.getItem(LAST_WORKSPACE_KEY)
    } catch {
      return null
    }
  },
  set(id, chosen) {
    try {
      sessionStorage.setItem(SESSION_WORKSPACE_KEY, id)
      if (chosen) localStorage.setItem(LAST_WORKSPACE_KEY, id)
    } catch {
      // Storage disabled: the choice lasts for this page only.
    }
  },
}

export function browserChannel(name = "meyrova:workspaces"): WorkspaceChannel | null {
  if (typeof BroadcastChannel === "undefined") return null
  const channel = new BroadcastChannel(name)
  return {
    post: (message) => channel.postMessage(message),
    listen: (handler) => {
      channel.onmessage = (event: MessageEvent<ChannelMessage>) => handler(event.data)
    },
  }
}

export function createWorkspaceStore<T>(options: WorkspaceStoreOptions<T>): WorkspaceStore<T> {
  const { dataVersion, createSeed, migrate } = options
  const newId = options.newId ?? defaultNewId
  const now = options.now ?? (() => new Date().toISOString())
  const keep = options.keepBackups ?? 3
  const selection = options.selection ?? browserSelection

  const listeners = new Set<() => void>()
  const noticeListeners = new Set<(n: WorkspaceNotice) => void>()
  const inflight = new Set<Promise<unknown>>()

  let repo: WorkspaceRepo | null = null
  let channel: WorkspaceChannel | null = null
  let booting: Promise<void> | null = null

  let meta: WorkspaceMeta = { status: "loading", issue: null, current: null, workspaces: [] }
  /** Last committed record of the open workspace. */
  let base: WorkspaceRecord<T> | null = null
  let view: T | null = null
  let pending: Pending<T>[] = []
  /** Bumped on every open: results for an older open are discarded. */
  let openSeq = 0

  const emit = () => listeners.forEach((l) => l())
  const notify = (n: WorkspaceNotice) => noticeListeners.forEach((l) => l(n))
  const track = <P extends Promise<unknown>>(p: P): P => {
    inflight.add(p)
    p.finally(() => inflight.delete(p)).catch(() => undefined)
    return p
  }

  function setMeta(patch: Partial<WorkspaceMeta>) {
    meta = { ...meta, ...patch }
  }

  function currentInfo(r: WorkspaceRecord<T>): CurrentWorkspace {
    return { id: r.id, name: r.name, revision: r.revision, token: tokenOf(r) }
  }

  function newRecord(data: T, name: string, origin: string): WorkspaceRecord<T> {
    const at = now()
    return { id: newId(), name, createdAt: at, updatedAt: at, revision: 1, epoch: newId(), dataVersion, origin, data }
  }

  function backupOf(r: WorkspaceRecord, reason: string): BackupRecord {
    const at = now()
    return { key: `${r.id}:${at}:${newId().slice(0, 8)}`, workspaceId: r.id, reason, createdAt: at, dataVersion: r.dataVersion, data: r.data }
  }

  function nextName(): string {
    const names = new Set(meta.workspaces.map((w) => w.name))
    let n = 1
    while (names.has(options.defaultName(n))) n++
    return options.defaultName(n)
  }

  /* ----------------------------- view state ---------------------------- */

  function recompute() {
    if (!base) return
    pending = pending.filter((p) => !(p.committed && p.committed <= base!.revision))
    let data = base.data
    for (const p of pending) {
      try {
        data = p.updater(data)
      } catch {
        // No longer applicable to the latest data; its commit will be rejected too.
      }
    }
    view = data
  }

  /** Takes a committed record of the open workspace if it is newer. */
  function adopt(record: WorkspaceRecord) {
    if (!base || record.id !== base.id) return
    if (record.dataVersion > dataVersion) {
      setReadonly("newerVersion")
      return
    }
    if (record.revision < base.revision) return
    const changed = record.revision !== base.revision || record.name !== base.name
    if (record.revision !== base.revision) {
      const data = record.dataVersion === dataVersion ? record.data : migrate(record.data, record.dataVersion)
      if (data === null) return
      base = { ...record, data: data as T }
      recompute()
    } else if (record.name !== base.name) {
      base = { ...base, name: record.name }
    }
    if (changed) {
      setMeta({ current: currentInfo(base) })
      emit()
    }
  }

  function setReadonly(issue: WorkspaceIssue) {
    setMeta({ status: "readonly", issue })
    emit()
  }

  /* ------------------------------ loading ------------------------------ */

  function initialWorkspace(): { workspace: WorkspaceRecord; backup?: BackupRecord } {
    let legacy: LegacyImport<T> | null = null
    try {
      legacy = options.importLegacy?.() ?? null
    } catch {
      legacy = null
    }
    if (!legacy) return { workspace: newRecord(createSeed(), options.defaultName(1), "seed") }
    const workspace = newRecord(legacy.data, options.defaultName(1), `legacy-v${legacy.fromVersion}`)
    const backup: BackupRecord = {
      ...backupOf(workspace, "legacy"),
      dataVersion: legacy.fromVersion,
      data: legacy.raw,
    }
    return { workspace, backup }
  }

  async function boot() {
    try {
      repo = await options.openRepo({ onVersionChange: () => setReadonly("versionChange") })
    } catch (error) {
      if (error instanceof StorageVersionError) {
        setMeta({ status: "readonly", issue: "newerVersion" })
        emit()
        return
      }
      if (!options.fallbackRepo) {
        setMeta({ status: "error", issue: "failed" })
        emit()
        return
      }
      repo = options.fallbackRepo()
    }
    if (!repo.persistent) setMeta({ issue: "notPersistent" })
    channel = options.channel?.() ?? null
    channel?.listen(onMessage)

    try {
      await repo.initialize(initialWorkspace)
      let list = await repo.list()
      if (list.length === 0) {
        const record = newRecord(createSeed(), options.defaultName(1), "seed")
        await repo.create(record)
        list = await repo.list()
      }
      setMeta({ workspaces: list })
      const preferred = selection.get()
      const target = list.find((w) => w.id === preferred) ?? [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
      // Opening a tab is not a choice: it must not change what new tabs open.
      await open(target.id, false)
    } catch {
      setMeta({ status: "error", issue: "failed" })
      emit()
    }
  }

  /** Brings a stored record to the current data version (with a backup first). */
  async function normalize(record: WorkspaceRecord): Promise<WorkspaceRecord<T> | "newer" | "missing"> {
    if (record.dataVersion > dataVersion) return "newer"
    const valid = migrate(record.data, record.dataVersion)
    if (valid && record.dataVersion === dataVersion) return { ...record, data: valid }

    await repo!.addBackup(backupOf(record, valid ? `v${record.dataVersion}` : "corrupted"), keep)
    let repaired = false
    const next = await repo!.update(record.id, (cur) => {
      if (cur.dataVersion > dataVersion) return undefined
      const upgraded = migrate(cur.data, cur.dataVersion)
      if (upgraded && cur.dataVersion === dataVersion) return undefined // another tab fixed it
      repaired = !upgraded
      return {
        ...cur,
        data: upgraded ?? createSeed(),
        dataVersion,
        revision: cur.revision + 1,
        epoch: upgraded ? cur.epoch : newId(),
        origin: upgraded ? cur.origin : "repaired",
        updatedAt: now(),
      }
    })
    if (!next) return "missing"
    if (next.dataVersion > dataVersion) return "newer"
    const data = migrate(next.data, next.dataVersion)
    if (!data) return "missing"
    if (repaired) notify({ type: "repaired", name: next.name })
    channel?.post({ type: "changed", id: next.id, revision: next.revision })
    return { ...next, data }
  }

  async function open(id: string, chosen = true): Promise<boolean> {
    const seq = ++openSeq
    base = null
    view = null
    pending = []
    setMeta({ status: meta.issue === "versionChange" ? "readonly" : "loading", current: null })
    emit()

    const stored = await repo!.read(id)
    if (seq !== openSeq) return false
    if (!stored) return false
    const record = await normalize(stored)
    if (seq !== openSeq) return false
    if (record === "missing") return false
    if (record === "newer") {
      setMeta({ status: "readonly", issue: "newerVersion" })
      emit()
      return false
    }
    base = record
    view = record.data
    selection.set(record.id, chosen)
    setMeta({
      status: meta.issue === "versionChange" ? "readonly" : "ready",
      current: currentInfo(record),
      workspaces: meta.workspaces.map((w) => (w.id === record.id ? toInfo(record) : w)),
    })
    emit()
    return true
  }

  async function refresh() {
    if (!base || !repo) return
    const { id } = base
    const seq = openSeq
    try {
      const record = await repo.read(id)
      if (seq !== openSeq) return
      if (!record) await handleRemoved(id)
      else adopt(record)
    } catch {
      // Keep showing what we have; the next change or focus retries.
    }
  }

  async function refreshList(): Promise<WorkspaceInfo[]> {
    if (!repo) return meta.workspaces
    const list = await repo.list()
    setMeta({ workspaces: list })
    const current = base && list.find((w) => w.id === base!.id)
    if (current && base && current.name !== base.name) {
      base = { ...base, name: current.name }
      setMeta({ current: currentInfo(base) })
    }
    emit()
    return list
  }

  async function handleRemoved(id: string) {
    const name = base?.id === id ? base.name : (meta.workspaces.find((w) => w.id === id)?.name ?? "")
    const list = await refreshList()
    if (base?.id !== id && meta.current?.id !== id) return
    const next = list[0]
    if (!next) return
    notify({ type: "removedElsewhere", name, next: next.name })
    await open(next.id)
  }

  function onMessage(message: ChannelMessage) {
    if (message.type === "changed") {
      if (base && message.id === base.id && message.revision > base.revision) track(refresh())
      else if (!meta.workspaces.some((w) => w.id === message.id)) track(refreshList())
    } else if (message.type === "list") {
      track(refreshList())
    } else if (message.type === "removed") {
      track(handleRemoved(message.id))
    }
  }

  function start(): Promise<void> {
    if (booting) return booting
    if (typeof window === "undefined") return Promise.resolve()
    booting = track(boot())
    if (options.attachWindowListeners !== false) {
      const resync = () => {
        track(refresh())
        track(refreshList().catch(() => meta.workspaces))
      }
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") resync()
      })
      window.addEventListener("pageshow", (event) => {
        if (event.persisted) resync()
      })
    }
    return booting
  }

  /* ------------------------------ writes ------------------------------- */

  function set(updater: (data: T) => T, opts: { token?: string } = {}): boolean {
    if (meta.status !== "ready" || !base || view === null || !repo) return false
    if (opts.token && opts.token !== tokenOf(base)) return false
    const next = updater(view) // validation errors propagate to the caller
    if (Object.is(next, view)) return true

    const entry: Pending<T> = { updater, committed: 0 }
    pending.push(entry)
    view = next
    emit()

    const id = base.id
    const epoch = opts.token ? base.epoch : null
    let rejected = false
    track(
      repo
        .update(id, (cur) => {
          if (epoch && cur.epoch !== epoch) return undefined // reset meanwhile
          if (cur.dataVersion !== dataVersion) return undefined
          let data: T
          try {
            data = updater(cur.data as T)
          } catch {
            rejected = true
            return undefined
          }
          if (Object.is(data, cur.data)) return undefined
          entry.committed = cur.revision + 1
          return { ...cur, data, revision: entry.committed, updatedAt: now() }
        })
        .then(
          (record) => {
            // Not committed (rejected, reset meanwhile, no-op): drop it from the view.
            if (!entry.committed) pending = pending.filter((p) => p !== entry)
            if (base?.id === id) {
              if (!record) void track(handleRemoved(id))
              else if (record.revision > base.revision) adopt(record)
              else {
                recompute()
                emit()
              }
            }
            if (entry.committed) channel?.post({ type: "changed", id, revision: entry.committed })
            if (rejected) notify({ type: "rejected" })
          },
          () => {
            entry.committed = 0
            pending = pending.filter((p) => p !== entry)
            if (base?.id === id) {
              recompute()
              emit()
            }
            notify({ type: "writeFailed" })
          },
        ),
    )
    return true
  }

  /** Replaces the data of the open workspace (new epoch, backup first). */
  async function replaceCurrent(data: T, origin: string, reason: string): Promise<boolean> {
    if (meta.status !== "ready" || !base || !repo) return false
    const id = base.id
    try {
      await repo.addBackup(backupOf(base, reason), keep)
      const record = await repo.update(id, (cur) => ({
        ...cur,
        data,
        dataVersion,
        epoch: newId(),
        revision: cur.revision + 1,
        origin,
        updatedAt: now(),
      }))
      if (!record) return false
      adopt(record)
      channel?.post({ type: "changed", id, revision: record.revision })
      return true
    } catch {
      notify({ type: "writeFailed" })
      return false
    }
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      void start()
      return () => listeners.delete(listener)
    },
    getSnapshot: () => view,
    getServerSnapshot: () => null,
    getMeta: () => meta,
    getServerMeta: () => null,
    set,
    start,

    reset: (data) => track(replaceCurrent(data, "reset", "before-reset")),

    async create(name) {
      if (!repo || meta.status !== "ready") return null
      const record = newRecord(createSeed(), name?.trim() || nextName(), "created")
      try {
        await track(repo.create(record))
      } catch {
        notify({ type: "writeFailed" })
        return null
      }
      channel?.post({ type: "list" })
      setMeta({ workspaces: [...meta.workspaces, toInfo(record)] })
      await track(open(record.id))
      return toInfo(record)
    },

    async switchTo(id) {
      if (!repo) return false
      if (base?.id === id) return true
      if (!meta.workspaces.some((w) => w.id === id)) return false
      return track(open(id))
    },

    async remove(id) {
      if (!repo || meta.status !== "ready") return false
      let removed = false
      try {
        removed = await track(repo.remove(id))
      } catch {
        notify({ type: "writeFailed" })
        return false
      }
      if (!removed) return false
      channel?.post({ type: "removed", id })
      const list = await track(refreshList())
      if (base?.id === id && list[0]) await track(open(list[0].id))
      return true
    },

    async rename(id, name) {
      const clean = name.trim()
      if (!repo || meta.status !== "ready" || !clean) return false
      const record = await track(repo.update(id, (cur) => ({ ...cur, name: clean, updatedAt: now() })))
      if (!record) return false
      channel?.post({ type: "list" })
      await track(refreshList())
      return true
    },

    async listBackups() {
      if (!repo || !base) return []
      return repo.listBackups(base.id)
    },

    async restoreBackup(key) {
      if (!repo || !base) return false
      const backup = await repo.readBackup(key)
      if (!backup || backup.workspaceId !== base.id) return false
      const data = migrate(backup.data, backup.dataVersion)
      if (!data) return false
      return track(replaceCurrent(data, "restored", "before-restore"))
    },

    onNotice(listener) {
      noticeListeners.add(listener)
      return () => noticeListeners.delete(listener)
    },

    async idle() {
      while (inflight.size > 0) await Promise.allSettled([...inflight])
    },
  }
}
