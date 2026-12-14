import { beforeEach, describe, expect, it } from "vitest"
import { createMemoryRepo } from "./memory-repo"
import { createWorkspaceStore, type ChannelMessage, type LegacyImport, type WorkspaceChannel, type WorkspaceNotice } from "./store"
import type { WorkspaceRepo } from "./types"

interface Doc {
  items: string[]
}

const isDoc = (v: unknown): v is Doc => !!v && typeof v === "object" && Array.isArray((v as Doc).items)
const add = (item: string) => (d: Doc) => ({ items: [...d.items, item] })

/* A browser profile: one repository, one message bus, one "last used" slot. */
let repo: ReturnType<typeof createMemoryRepo>
let bus: Set<{ handler?: (m: ChannelMessage) => void }>
let lastUsed: string | null
let legacy: LegacyImport<Doc> | null

beforeEach(() => {
  repo = createMemoryRepo({ persistent: true })
  bus = new Set()
  lastUsed = null
  legacy = null
})

function channel(): WorkspaceChannel {
  const me: { handler?: (m: ChannelMessage) => void } = {}
  bus.add(me)
  return {
    // Like BroadcastChannel: async, never delivered to the sender.
    post: (message) => bus.forEach((m) => m !== me && queueMicrotask(() => m.handler?.(message))),
    listen: (handler) => {
      me.handler = handler
    },
  }
}

/** One tab: its own sessionStorage slot, shared repo and bus. */
function tab(sharedRepo: WorkspaceRepo = repo) {
  let session: string | null = null
  const notices: WorkspaceNotice[] = []
  const store = createWorkspaceStore<Doc>({
    dataVersion: 2,
    openRepo: async () => sharedRepo,
    createSeed: () => ({ items: ["seed"] }),
    migrate: (data, from) => {
      if (from === 1 && data && typeof data === "object" && Array.isArray((data as { list?: unknown }).list)) {
        return { items: (data as { list: string[] }).list }
      }
      return from === 2 && isDoc(data) ? data : null
    },
    importLegacy: () => legacy,
    defaultName: (n) => `WS ${n}`,
    selection: {
      get: () => session ?? lastUsed,
      set: (id, chosen) => {
        session = id
        if (chosen) lastUsed = id
      },
    },
    channel,
    attachWindowListeners: false,
  })
  store.onNotice((n) => notices.push(n))
  return Object.assign(store, { notices })
}

/** Lets messages travel and all tabs settle. */
async function settle(...tabs: ReturnType<typeof tab>[]) {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 0))
    await Promise.all(tabs.map((t) => t.idle()))
  }
}

const currentId = (t: ReturnType<typeof tab>) => t.getMeta().current!.id
const stored = async (id: string) => (await repo.read(id))!.data as Doc

describe("first visit and legacy data", () => {
  it("creates exactly one workspace even when two tabs open at once", async () => {
    const a = tab()
    const b = tab()
    await Promise.all([a.start(), b.start()])
    expect(await repo.list()).toHaveLength(1)
    expect(currentId(a)).toBe(currentId(b))
    expect(a.getSnapshot()).toEqual({ items: ["seed"] })
  })

  it("imports legacy data once into the first workspace, with a backup", async () => {
    legacy = { data: { items: ["old task"] }, fromVersion: 1, raw: { list: ["old task"] }, source: "meyrova:data" }
    const a = tab()
    await a.start()
    expect(a.getSnapshot()).toEqual({ items: ["old task"] })
    expect((await repo.read(currentId(a)))!.origin).toBe("legacy-v1")
    const backups = await a.listBackups()
    expect(backups.map((b) => b.reason)).toEqual(["legacy"])

    // Changes made after the import survive re-opening: no second import.
    a.set(add("new"))
    await settle(a)
    const reopened = tab()
    await reopened.start()
    expect(reopened.getSnapshot()).toEqual({ items: ["old task", "new"] })
    expect(await repo.list()).toHaveLength(1)
  })

  it("restores the imported legacy backup", async () => {
    legacy = { data: { items: ["legacy"] }, fromVersion: 1, raw: { list: ["legacy"] }, source: "meyrova:data" }
    const a = tab()
    await a.start()
    a.set(add("later"))
    await settle(a)
    const [backup] = await a.listBackups()
    expect(await a.restoreBackup(backup.key)).toBe(true)
    expect(a.getSnapshot()).toEqual({ items: ["legacy"] })
    expect((await a.listBackups()).some((b) => b.reason === "before-restore")).toBe(true)
  })
})

describe("one workspace in several tabs (scenario C)", () => {
  it("keeps both changes when two tabs write at the same moment", async () => {
    const a = tab()
    const b = tab()
    await Promise.all([a.start(), b.start()])
    a.set(add("from A"))
    b.set(add("from B")) // B has not seen A's change yet
    await settle(a, b)
    expect((await stored(currentId(a))).items).toEqual(["seed", "from A", "from B"])
    expect(a.getSnapshot()).toEqual(b.getSnapshot())
  })

  it("delivers committed changes to the other tab", async () => {
    const a = tab()
    const b = tab()
    await Promise.all([a.start(), b.start()])
    a.set(add("x"))
    await settle(a, b)
    expect(b.getSnapshot()!.items).toEqual(["seed", "x"])
    expect(b.getMeta().current!.revision).toBe(a.getMeta().current!.revision)
  })

  it("rolls back and reports a change that no longer fits the latest data", async () => {
    const a = tab()
    const b = tab()
    await Promise.all([a.start(), b.start()])
    a.set(add("A"))
    // Valid on B's view, but not on the stored data once A's change is in.
    b.set((d) => {
      if (d.items.includes("A")) throw new Error("conflict")
      return add("B")(d)
    })
    expect(b.getSnapshot()!.items).toContain("B") // optimistic
    await settle(a, b)
    expect((await stored(currentId(a))).items).toEqual(["seed", "A"])
    expect(b.getSnapshot()!.items).toEqual(["seed", "A"])
    expect(b.notices).toContainEqual({ type: "rejected" })
  })

  it("rolls back and reports a failed write", async () => {
    const a = tab()
    await a.start()
    repo.failNext(new Error("QuotaExceededError"))
    a.set(add("lost"))
    await settle(a)
    expect(a.getSnapshot()).toEqual({ items: ["seed"] })
    expect(a.notices).toContainEqual({ type: "writeFailed" })
  })

  it("throws validation errors synchronously without writing", async () => {
    const a = tab()
    await a.start()
    expect(() =>
      a.set(() => {
        throw new Error("invalid")
      }),
    ).toThrow("invalid")
    await settle(a)
    expect(a.getMeta().current!.revision).toBe(1)
  })
})

describe("several workspaces (scenarios A and B)", () => {
  it("switching in one tab does not switch or change another tab", async () => {
    const a = tab()
    const b = tab()
    await Promise.all([a.start(), b.start()])
    const first = currentId(a)
    const second = await a.create("Family")
    await settle(a, b)
    expect(currentId(a)).toBe(second!.id)
    expect(currentId(b)).toBe(first)

    a.set(add("only in Family"))
    await settle(a, b)
    expect(b.getSnapshot()).toEqual({ items: ["seed"] })
    expect(await stored(first)).toEqual({ items: ["seed"] })
    expect(await stored(second!.id)).toEqual({ items: ["seed", "only in Family"] })
    expect(b.getMeta().workspaces.map((w) => w.name)).toEqual(["WS 1", "Family"])
  })

  it("never shows the previous workspace's data while switching", async () => {
    const a = tab()
    await a.start()
    a.set(add("in WS 1"))
    await settle(a)
    const first = currentId(a)
    const second = (await a.create())!
    expect(second.name).toBe("WS 2")
    const switching = a.switchTo(first)
    expect(a.getSnapshot()).toBeNull()
    expect(a.getMeta().current).toBeNull()
    await switching
    expect(a.getSnapshot()).toEqual({ items: ["seed", "in WS 1"] })
  })

  it("a new tab opens the workspace used last", async () => {
    const a = tab()
    await a.start()
    const second = (await a.create("Second"))!
    const c = tab()
    await c.start()
    expect(currentId(c)).toBe(second.id)
  })

  it("separate browser profiles do not share anything", async () => {
    const a = tab(createMemoryRepo())
    const b = tab(createMemoryRepo())
    await Promise.all([a.start(), b.start()])
    a.set(add("only A"))
    await settle(a, b)
    expect(b.getSnapshot()).toEqual({ items: ["seed"] })
    expect(currentId(a)).not.toBe(currentId(b))
  })
})

describe("reset and delete", () => {
  it("resets only the open workspace and ignores undo from before the reset", async () => {
    const a = tab()
    await a.start()
    const first = currentId(a)
    await a.create("Second")
    a.set(add("doomed"))
    await settle(a)
    const tokenBefore = a.getMeta().current!.token

    expect(await a.reset({ items: ["fresh"] })).toBe(true)
    expect(a.getSnapshot()).toEqual({ items: ["fresh"] })
    expect(a.set(add("late undo"), { token: tokenBefore })).toBe(false)
    expect(await stored(first)).toEqual({ items: ["seed"] })
    expect((await a.listBackups()).map((b) => b.reason)).toContain("before-reset")
  })

  it("refuses to delete the only workspace", async () => {
    const a = tab()
    await a.start()
    expect(await a.remove(currentId(a))).toBe(false)
    expect(await repo.list()).toHaveLength(1)
  })

  it("deleting a workspace open in another tab moves that tab elsewhere", async () => {
    const a = tab()
    const b = tab()
    await Promise.all([a.start(), b.start()])
    const first = currentId(a)
    const second = (await a.create("Doomed"))!
    await settle(a, b)
    await b.switchTo(second.id)
    await a.switchTo(first)

    expect(await a.remove(second.id)).toBe(true)
    await settle(a, b)
    expect(currentId(b)).toBe(first)
    expect(b.notices).toContainEqual({ type: "removedElsewhere", name: "Doomed", next: "WS 1" })
    expect(await stored(first)).toEqual({ items: ["seed"] })
  })
})

describe("stored data versions", () => {
  it("opens data of a newer app version read-only and never writes it", async () => {
    const a = tab()
    await a.start()
    const id = currentId(a)
    await repo.update(id, (cur) => ({ ...cur, dataVersion: 3, data: { future: true } }))
    const b = tab()
    await b.start()
    expect(b.getMeta().status).toBe("readonly")
    expect(b.getSnapshot()).toBeNull()
    expect(b.set(add("x"))).toBe(false)
    expect((await repo.read(id))!.data).toEqual({ future: true })
  })

  it("upgrades an older record once, keeping a backup", async () => {
    const a = tab()
    await a.start()
    const id = currentId(a)
    await repo.update(id, (cur) => ({ ...cur, dataVersion: 1, data: { list: ["v1 item"] } }))
    const b = tab()
    await b.start()
    expect(b.getSnapshot()).toEqual({ items: ["v1 item"] })
    expect((await repo.read(id))!.dataVersion).toBe(2)
    expect((await b.listBackups()).map((x) => x.reason)).toEqual(["v1"])
  })

  it("replaces corrupted data with the seed, keeping the corrupted copy", async () => {
    const a = tab()
    await a.start()
    const id = currentId(a)
    await repo.update(id, (cur) => ({ ...cur, data: "garbage" }))
    const b = tab()
    await b.start()
    expect(b.getSnapshot()).toEqual({ items: ["seed"] })
    expect(b.notices).toContainEqual({ type: "repaired", name: "WS 1" })
    const backups = await b.listBackups()
    expect(backups[0].reason).toBe("corrupted")
  })
})
