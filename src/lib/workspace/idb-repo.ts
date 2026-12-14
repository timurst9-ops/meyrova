import { backupInfo, byCreated, toInfo, type BackupRecord, type WorkspaceRecord, type WorkspaceRepo } from "./types"

/*
 * IndexedDB-backed repository. Each method is a single transaction:
 * readwrite transactions over the same store are serialised by the browser
 * across all tabs, so a read-modify-write here always sees the latest data.
 */

export const DB_NAME = "meyrova"
const DB_VERSION = 1
const WORKSPACES = "workspaces"
const BACKUPS = "backups"
const META = "meta"

export class StorageVersionError extends Error {
  constructor() {
    super("The stored data belongs to a newer MEYROVA version")
    this.name = "StorageVersionError"
  }
}

export interface IdbHooks {
  /** Another tab opened a newer database version; this connection was closed. */
  onVersionChange: () => void
}

export function openIdbRepo(hooks: IdbHooks, name = DB_NAME): Promise<WorkspaceRepo> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available"))
      return
    }
    let request: IDBOpenDBRequest
    try {
      request = indexedDB.open(name, DB_VERSION)
    } catch (error) {
      reject(error)
      return
    }
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(WORKSPACES)) db.createObjectStore(WORKSPACES, { keyPath: "id" })
      if (!db.objectStoreNames.contains(BACKUPS)) {
        db.createObjectStore(BACKUPS, { keyPath: "key" }).createIndex("workspaceId", "workspaceId")
      }
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META)
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        hooks.onVersionChange()
      }
      resolve(createIdbRepo(db))
    }
    request.onerror = () => {
      const error = request.error
      reject(error?.name === "VersionError" ? new StorageVersionError() : (error ?? new Error("IndexedDB open failed")))
    }
  })
}

type Body<R> = (tx: IDBTransaction, done: (result: R) => void, fail: (error: unknown) => void) => void

/** Runs `body` in one transaction; resolves after it has committed. */
function run<R>(db: IDBDatabase, stores: string[], mode: IDBTransactionMode, body: Body<R>): Promise<R> {
  return new Promise<R>((resolve, reject) => {
    let tx: IDBTransaction
    try {
      tx = db.transaction(stores, mode)
    } catch (error) {
      reject(error)
      return
    }
    let result: R
    let failure: unknown
    const fail = (error: unknown) => {
      failure = error
      try {
        tx.abort()
      } catch {
        // Already finished.
      }
    }
    tx.oncomplete = () => resolve(result)
    tx.onabort = () => reject(failure ?? tx.error ?? new Error("Transaction aborted"))
    tx.onerror = () => {
      failure ??= tx.error
    }
    try {
      body(
        tx,
        (r) => {
          result = r
        },
        fail,
      )
    } catch (error) {
      fail(error)
    }
  })
}

/** Wraps a request callback so a thrown error aborts the transaction cleanly. */
const guarded =
  (fail: (e: unknown) => void, fn: () => void) =>
  () => {
    try {
      fn()
    } catch (error) {
      fail(error)
    }
  }

function createIdbRepo(db: IDBDatabase): WorkspaceRepo {
  return {
    persistent: true,

    initialize(init) {
      return run<boolean>(db, [WORKSPACES, BACKUPS, META], "readwrite", (tx, done, fail) => {
        const meta = tx.objectStore(META)
        const workspaces = tx.objectStore(WORKSPACES)
        const marker = meta.get("initialized")
        marker.onsuccess = guarded(fail, () => {
          if (marker.result) return done(false)
          const count = workspaces.count()
          count.onsuccess = guarded(fail, () => {
            if (count.result > 0) {
              meta.put({ at: new Date().toISOString() }, "initialized")
              return done(false)
            }
            const { workspace, backup } = init()
            workspaces.put(workspace)
            if (backup) tx.objectStore(BACKUPS).put(backup)
            meta.put({ at: workspace.createdAt, workspaceId: workspace.id, origin: workspace.origin }, "initialized")
            done(true)
          })
        })
      })
    },

    list() {
      return run(db, [WORKSPACES], "readonly", (tx, done, fail) => {
        const all = tx.objectStore(WORKSPACES).getAll()
        all.onsuccess = guarded(fail, () => done((all.result as WorkspaceRecord[]).map(toInfo).sort(byCreated)))
      })
    },

    read(id) {
      return run(db, [WORKSPACES], "readonly", (tx, done, fail) => {
        const get = tx.objectStore(WORKSPACES).get(id)
        get.onsuccess = guarded(fail, () => done(get.result as WorkspaceRecord | undefined))
      })
    },

    update(id, mutate) {
      return run(db, [WORKSPACES], "readwrite", (tx, done, fail) => {
        const store = tx.objectStore(WORKSPACES)
        const get = store.get(id)
        get.onsuccess = guarded(fail, () => {
          const current = get.result as WorkspaceRecord | undefined
          if (!current) return done(undefined)
          const next = mutate(current)
          if (next) store.put(next)
          done(next ?? current)
        })
      })
    },

    create(record) {
      return run<void>(db, [WORKSPACES], "readwrite", (tx, done) => {
        tx.objectStore(WORKSPACES).add(record)
        done()
      })
    },

    remove(id) {
      return run<boolean>(db, [WORKSPACES, BACKUPS], "readwrite", (tx, done, fail) => {
        const workspaces = tx.objectStore(WORKSPACES)
        const count = workspaces.count()
        count.onsuccess = guarded(fail, () => {
          if (count.result <= 1) return done(false)
          workspaces.delete(id)
          const backups = tx.objectStore(BACKUPS)
          const keys = backups.index("workspaceId").getAllKeys(id)
          keys.onsuccess = guarded(fail, () => {
            for (const key of keys.result) backups.delete(key)
            done(true)
          })
        })
      })
    },

    addBackup(backup, keep) {
      return run<void>(db, [BACKUPS], "readwrite", (tx, done, fail) => {
        const store = tx.objectStore(BACKUPS)
        store.put(backup)
        const all = store.index("workspaceId").getAll(backup.workspaceId)
        all.onsuccess = guarded(fail, () => {
          const sorted = (all.result as BackupRecord[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          for (const old of sorted.slice(keep)) store.delete(old.key)
          done()
        })
      })
    },

    listBackups(workspaceId) {
      return run(db, [BACKUPS], "readonly", (tx, done, fail) => {
        const all = tx.objectStore(BACKUPS).index("workspaceId").getAll(workspaceId)
        all.onsuccess = guarded(fail, () =>
          done((all.result as BackupRecord[]).map(backupInfo).sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
        )
      })
    },

    readBackup(key) {
      return run(db, [BACKUPS], "readonly", (tx, done, fail) => {
        const get = tx.objectStore(BACKUPS).get(key)
        get.onsuccess = guarded(fail, () => done(get.result as BackupRecord | undefined))
      })
    },
  }
}
