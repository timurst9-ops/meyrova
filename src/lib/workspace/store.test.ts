import { beforeEach, describe, expect, it, vi } from "vitest"
import { MemoryStorage } from "@/test/memory-storage"
import { BACKUP_PREFIX, LEGACY_KEY, WORKSPACE_KEY, createWorkspaceStore, type Envelope } from "./store"

interface Doc {
  items: string[]
}

const isDoc = (v: unknown): v is Doc => !!v && typeof v === "object" && Array.isArray((v as Doc).items)

let storage: MemoryStorage

/** One store instance = one browser tab of the same profile. */
function tab(seed: string[] = ["seed"]) {
  return createWorkspaceStore<Doc>({
    dataVersion: 2,
    storage: () => storage,
    createSeed: () => ({ items: [...seed] }),
    migrate: (data, from) => {
      if (from === 1 && data && typeof data === "object") return { items: (data as { list: string[] }).list }
      return from === 2 && isDoc(data) ? data : null
    },
    importLegacy: (raw) => {
      const r = raw as { version?: number; list?: string[]; items?: string[] }
      if (r?.version === 1 && Array.isArray(r.list)) return { data: { items: r.list }, fromVersion: 1 }
      if (r?.version === 2 && Array.isArray(r.items)) return { data: { items: r.items }, fromVersion: 2 }
      return null
    },
  })
}

const add = (item: string) => (d: Doc) => ({ items: [...d.items, item] })
const stored = (): Envelope<Doc> => JSON.parse(storage.getItem(WORKSPACE_KEY)!)
const backups = () => storage.keys().filter((k) => k.startsWith(BACKUP_PREFIX))

beforeEach(() => {
  storage = new MemoryStorage()
})

describe("bootstrap", () => {
  it("seeds a new workspace once and reads it without writing afterwards", () => {
    const a = tab()
    expect(a.getSnapshot().items).toEqual(["seed"])
    expect(stored().revision).toBe(1)
    const writes = storage.writes

    const b = tab()
    expect(b.getSnapshot().items).toEqual(["seed"])
    expect(b.getMeta().workspaceId).toBe(a.getMeta().workspaceId)
    b.sync()
    expect(storage.writes).toBe(writes) // reads never write
  })

  it("imports legacy v1 data once, with a backup first", () => {
    storage.setItem(LEGACY_KEY, JSON.stringify({ version: 1, list: ["old task"] }))
    const a = tab()
    expect(a.getSnapshot().items).toEqual(["old task"])
    expect(stored().origin).toBe(1)
    expect(backups()).toHaveLength(1)
    expect(storage.getItem(LEGACY_KEY)).not.toBeNull() // legacy key is left for old tabs

    const b = tab()
    expect(b.getSnapshot().items).toEqual(["old task"])
    expect(backups()).toHaveLength(1) // no second import / backup
  })

  it("imports legacy v2 data unchanged", () => {
    storage.setItem(LEGACY_KEY, JSON.stringify({ version: 2, items: ["x", "y"] }))
    expect(tab().getSnapshot().items).toEqual(["x", "y"])
    expect(stored().origin).toBe(2)
  })

  it("backs up corrupted data instead of silently wiping it", () => {
    storage.setItem(WORKSPACE_KEY, "{not json")
    const a = tab()
    expect(a.getSnapshot().items).toEqual(["seed"])
    expect(backups().map((k) => storage.getItem(k))).toContain("{not json")
  })

  it("becomes read-only for a newer data version and never overwrites it", () => {
    const newer = JSON.stringify({ schema: 1, dataVersion: 3, workspaceId: "w", revision: 9, lineage: [], data: { v3: true } })
    storage.setItem(WORKSPACE_KEY, newer)
    const a = tab()
    a.getSnapshot()
    expect(a.getMeta().status).toBe("readonly")
    expect(a.set(add("x"))).toBe(false)
    a.reset({ items: [] })
    expect(storage.getItem(WORKSPACE_KEY)).toBe(newer)
  })
})

describe("concurrent tabs", () => {
  it("applies writes to the latest stored data, not a stale copy (missed storage event)", () => {
    const a = tab()
    const b = tab()
    a.getSnapshot()
    b.getSnapshot()
    a.set(add("from A"))
    // B never received the storage event for A's write.
    b.set(add("from B"))
    expect(stored().data.items).toEqual(["seed", "from A", "from B"])
    expect(stored().revision).toBe(3)
  })

  it("re-applies a write that a concurrent tab overwrote (lost update)", () => {
    const a = tab()
    const b = tab()
    a.getSnapshot()
    b.getSnapshot()
    const base = storage.getItem(WORKSPACE_KEY)!

    a.set(add("from A"))
    // B read the same base before A wrote, then wrote on top of it: A's change is gone.
    storage.setItem(WORKSPACE_KEY, base)
    b.sync()
    b.set(add("from B"))
    expect(stored().data.items).toEqual(["seed", "from B"])

    a.sync() // storage event reaches A: it notices its write is missing and rebases
    expect(stored().data.items).toEqual(["seed", "from B", "from A"])
    expect(a.getSnapshot().items).toEqual(["seed", "from B", "from A"])

    const writes = storage.writes
    b.sync()
    a.sync()
    expect(storage.writes).toBe(writes) // converged: no ping-pong
  })

  it("does not loop when tabs keep syncing each other", () => {
    const a = tab()
    const b = tab()
    a.getSnapshot()
    b.getSnapshot()
    a.set(add("1"))
    const writes = storage.writes
    for (let i = 0; i < 10; i++) {
      b.sync()
      a.sync()
    }
    expect(storage.writes).toBe(writes)
    expect(b.getSnapshot().items).toEqual(["seed", "1"])
  })

  it("propagates updater errors and keeps state unchanged", () => {
    const a = tab()
    a.getSnapshot()
    const before = storage.getItem(WORKSPACE_KEY)
    expect(() =>
      a.set(() => {
        throw new Error("invalid")
      }),
    ).toThrow("invalid")
    expect(storage.getItem(WORKSPACE_KEY)).toBe(before)
  })

  it("picks up storage events after subscribe", async () => {
    const a = tab()
    const b = tab()
    a.getSnapshot()
    b.getSnapshot()
    const listener = vi.fn()
    const unsubscribe = b.subscribe(listener)
    a.set(add("evt"))
    window.dispatchEvent(new StorageEvent("storage", { key: WORKSPACE_KEY }))
    expect(b.getSnapshot().items).toEqual(["seed", "evt"])
    expect(listener).toHaveBeenCalled()
    unsubscribe()
  })

  it("re-reads on subscribe to catch changes made before it", async () => {
    const a = tab()
    const b = tab()
    b.getSnapshot()
    a.set(add("early"))
    b.subscribe(() => {})
    await Promise.resolve()
    expect(b.getSnapshot().items).toEqual(["seed", "early"])
  })
})

describe("reset", () => {
  it("starts a new workspace and ignores delayed actions of the old one", () => {
    const a = tab()
    const b = tab()
    a.getSnapshot()
    b.getSnapshot()
    const oldId = a.getMeta().workspaceId

    b.reset({ items: ["fresh"] })
    expect(stored().workspaceId).not.toBe(oldId)

    // An undo or a late assistant reply created before the reset:
    expect(a.set(add("stale"), { workspaceId: oldId })).toBe(false)
    expect(stored().data.items).toEqual(["fresh"])
    expect(a.getSnapshot().items).toEqual(["fresh"])
  })

  it("does not rebase writes from the previous workspace", () => {
    const a = tab()
    const b = tab()
    a.getSnapshot()
    b.getSnapshot()
    a.set(add("before reset"))
    b.reset({ items: ["fresh"] })
    a.sync()
    expect(stored().data.items).toEqual(["fresh"])
  })

  it("re-creates the workspace when storage is cleared", () => {
    const a = tab()
    a.set(add("x"))
    storage.clear()
    a.sync()
    expect(a.getSnapshot().items).toEqual(["seed"])
    expect(storage.getItem(WORKSPACE_KEY)).not.toBeNull()
  })
})

describe("backups", () => {
  it("restores a legacy backup into a new workspace and backs up the current one", () => {
    storage.setItem(LEGACY_KEY, JSON.stringify({ version: 1, list: ["legacy"] }))
    const a = tab()
    a.set(add("later"))
    const [legacy] = a.listBackups()
    expect(legacy.reason).toBe("legacy")

    expect(a.restoreBackup(legacy.key)).toBe(true)
    expect(a.getSnapshot().items).toEqual(["legacy"])
    expect(stored().origin).toBe("restored")
    expect(a.listBackups().some((b) => b.reason === "before-restore")).toBe(true)
  })

  it("keeps at most three backups", () => {
    const a = tab()
    a.getSnapshot()
    for (let i = 0; i < 5; i++) {
      storage.setItem(WORKSPACE_KEY, `broken ${i}`)
      a.sync()
    }
    expect(backups().length).toBeLessThanOrEqual(3)
  })
})
