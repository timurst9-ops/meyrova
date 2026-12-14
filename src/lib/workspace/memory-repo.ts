import { backupInfo, byCreated, toInfo, type BackupRecord, type WorkspaceRecord, type WorkspaceRepo } from "./types"

/**
 * In-memory repository with the same guarantees as IndexedDB: operations run
 * one at a time, in call order, on copies of the stored values.
 * Used when IndexedDB is unavailable (data then lives only in this tab) and
 * in unit tests, where several stores sharing one repo play several tabs.
 */
export function createMemoryRepo(options: { persistent?: boolean } = {}): WorkspaceRepo & { failNext(error: Error): void } {
  const workspaces = new Map<string, WorkspaceRecord>()
  const backups = new Map<string, BackupRecord>()
  let initialized = false
  let queue: Promise<unknown> = Promise.resolve()
  let nextFailure: Error | null = null

  const clone = <V>(value: V): V => (value === undefined ? value : JSON.parse(JSON.stringify(value)))

  /** Serialises operations, like IndexedDB readwrite transactions. */
  function run<R>(fn: () => R): Promise<R> {
    const result = queue.then(() => {
      if (nextFailure) {
        const error = nextFailure
        nextFailure = null
        throw error
      }
      return fn()
    })
    queue = result.catch(() => undefined)
    return result
  }

  return {
    persistent: options.persistent ?? false,

    failNext(error) {
      nextFailure = error
    },

    initialize(init) {
      return run(() => {
        if (initialized) return false
        initialized = true
        if (workspaces.size > 0) return false
        const { workspace, backup } = clone(init())
        workspaces.set(workspace.id, workspace)
        if (backup) backups.set(backup.key, backup)
        return true
      })
    },

    list() {
      return run(() => [...workspaces.values()].map(toInfo).sort(byCreated))
    },

    read(id) {
      return run(() => clone(workspaces.get(id)))
    },

    update(id, mutate) {
      return run(() => {
        const current = workspaces.get(id)
        if (!current) return undefined
        const next = mutate(clone(current))
        if (next) workspaces.set(id, clone(next))
        return clone(next ?? current)
      })
    },

    create(record) {
      return run(() => {
        if (workspaces.has(record.id)) throw new Error("Workspace already exists")
        workspaces.set(record.id, clone(record))
      })
    },

    remove(id) {
      return run(() => {
        if (workspaces.size <= 1 || !workspaces.has(id)) return false
        workspaces.delete(id)
        for (const [key, b] of backups) if (b.workspaceId === id) backups.delete(key)
        return true
      })
    },

    addBackup(backup, keep) {
      return run(() => {
        backups.set(backup.key, clone(backup))
        const own = [...backups.values()]
          .filter((b) => b.workspaceId === backup.workspaceId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        for (const old of own.slice(keep)) backups.delete(old.key)
      })
    },

    listBackups(workspaceId) {
      return run(() =>
        [...backups.values()]
          .filter((b) => b.workspaceId === workspaceId)
          .map(backupInfo)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      )
    },

    readBackup(key) {
      return run(() => clone(backups.get(key)))
    },
  }
}
