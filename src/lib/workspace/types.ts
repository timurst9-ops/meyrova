/*
 * Demo Workspace storage model.
 *
 * Browser profile  — one IndexedDB database ("meyrova"), shared by its tabs.
 * Demo Workspace   — one record in it: its own tasks, accounts, budgets,
 *                    events, notifications, chat and profile.
 * Tab              — shows exactly one workspace, chosen per tab.
 * There is no user account: nothing here is sent to a server.
 */

export interface WorkspaceRecord<T = unknown> {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  /** +1 on every committed write; lets tabs tell newer data from older. */
  revision: number
  /** Changes on reset/restore: actions created before it are ignored. */
  epoch: string
  dataVersion: number
  /** How the data came to be: seed, created, legacy-v1, reset, restored … */
  origin: string
  data: T
}

export interface WorkspaceInfo {
  id: string
  name: string
  createdAt: string
  updatedAt: string
}

export interface BackupRecord {
  key: string
  workspaceId: string
  reason: string
  createdAt: string
  dataVersion: number
  data: unknown
}

export interface BackupInfo {
  key: string
  workspaceId: string
  reason: string
  createdAt: string
  size: number
}

/**
 * Persistence for workspaces. Every method is one atomic transaction; the
 * `mutate` callbacks run inside it against the freshly read record, so two
 * tabs can never overwrite each other with stale data.
 */
export interface WorkspaceRepo {
  readonly persistent: boolean
  /** Creates the first workspace once per browser profile (safe to call from many tabs). */
  initialize(init: () => { workspace: WorkspaceRecord; backup?: BackupRecord }): Promise<boolean>
  list(): Promise<WorkspaceInfo[]>
  read(id: string): Promise<WorkspaceRecord | undefined>
  /** Returns the stored record after the transaction; undefined if it does not exist. */
  update(id: string, mutate: (current: WorkspaceRecord) => WorkspaceRecord | undefined): Promise<WorkspaceRecord | undefined>
  create(record: WorkspaceRecord): Promise<void>
  /** Deletes a workspace and its backups; refuses to delete the last one. */
  remove(id: string): Promise<boolean>
  /** Adds a backup and keeps only the newest `keep` of that workspace. */
  addBackup(backup: BackupRecord, keep: number): Promise<void>
  listBackups(workspaceId: string): Promise<BackupInfo[]>
  readBackup(key: string): Promise<BackupRecord | undefined>
}

export function toInfo(r: WorkspaceRecord): WorkspaceInfo {
  return { id: r.id, name: r.name, createdAt: r.createdAt, updatedAt: r.updatedAt }
}

export function backupInfo(b: BackupRecord): BackupInfo {
  let size = 0
  try {
    size = JSON.stringify(b.data)?.length ?? 0
  } catch {
    // Unserialisable data: size stays 0.
  }
  return { key: b.key, workspaceId: b.workspaceId, reason: b.reason, createdAt: b.createdAt, size }
}

export const byCreated = (a: { createdAt: string }, b: { createdAt: string }) => a.createdAt.localeCompare(b.createdAt)
