import type { BrowserContext, Page } from "@playwright/test"
import { expect, test } from "./helpers"

/*
 * Real Edge, real IndexedDB, real tabs.
 * Pages of one context = tabs of one browser profile; contexts = profiles.
 */

type Task = { id: string; title: string; completed: boolean }
type Record = {
  id: string
  name: string
  revision: number
  origin: string
  data: { tasks: Task[]; accounts: { id: string }[]; profile: { name: string }; transactions: unknown[] }
}

/** Reads the whole database of the page's browser profile. */
function readDb(page: Page): Promise<{ workspaces: Record[]; backups: { reason: string; workspaceId: string }[] }> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open("meyrova")
        // Never create the database from the test: that is the app’s job.
        open.onupgradeneeded = () => open.transaction?.abort()
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const db = open.result
          const tx = db.transaction(["workspaces", "backups"], "readonly")
          const ws = tx.objectStore("workspaces").getAll()
          const bk = tx.objectStore("backups").getAll()
          tx.oncomplete = () => {
            db.close()
            resolve({ workspaces: ws.result, backups: bk.result })
          }
        }
      }),
  )
}

const sessionWorkspace = (page: Page) => page.evaluate(() => sessionStorage.getItem("meyrova:session-workspace"))

async function openApp(page: Page, path = "/") {
  await page.goto(path)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  if (path === "/") await page.locator('[role="checkbox"]').first().waitFor()
  if (path === "/settings") await page.locator("#workspaces code").waitFor()
}

/** A same-origin page without the app, to prepare storage before the app runs. */
async function blankPage(context: BrowserContext): Promise<Page> {
  const page = await context.newPage()
  await page.route("**/__blank", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>blank</title>" }))
  await page.goto("/__blank")
  return page
}

const openTaskTitles = (page: Page) =>
  page.$$eval('[role="checkbox"][aria-checked="false"]', (els) =>
    els.map((el) => (el.getAttribute("aria-label") ?? "").replace(/^.*«(.*)».*$/, "$1")),
  )

test("C: two tabs of one workspace writing at the same moment keep both changes", async ({ context }) => {
  const a = await context.newPage()
  const b = await context.newPage()
  await openApp(a)
  await openApp(b)
  const [first, second] = await openTaskTitles(a)

  // B clicks as soon as A announces its click, before any sync can reach B.
  await b.evaluate(() => {
    new BroadcastChannel("race").onmessage = () =>
      (document.querySelectorAll('[role="checkbox"][aria-checked="false"]')[1] as HTMLElement).click()
  })
  await a.evaluate(() => {
    new BroadcastChannel("race").postMessage("go")
    ;(document.querySelector('[role="checkbox"][aria-checked="false"]') as HTMLElement).click()
  })

  await expect
    .poll(async () => {
      const [ws] = (await readDb(a)).workspaces
      return [first, second].map((title) => ws.data.tasks.find((t) => t.title === title)?.completed)
    })
    .toEqual([true, true])
  await expect.poll(async () => (await openTaskTitles(b)).includes(first)).toBe(false)
  await expect.poll(async () => (await openTaskTitles(a)).includes(second)).toBe(false)
})

test("B: two tabs can show different workspaces without switching each other", async ({ context }) => {
  const a = await context.newPage()
  const b = await context.newPage()
  await openApp(a, "/settings")
  await openApp(b)
  const firstId = await sessionWorkspace(b)

  // A creates and opens a new workspace.
  await a.getByRole("button", { name: "Новое пространство" }).click()
  await a.getByLabel("Название").fill("Семья")
  await a.getByRole("dialog").getByRole("button", { name: "Новое пространство" }).click()
  await expect(a.getByText("Создано пространство «Семья»")).toBeVisible()
  await expect(a.getByText("Семья", { exact: true }).first()).toBeVisible()
  const secondId = await sessionWorkspace(a)
  expect(secondId).not.toBe(firstId)

  // A changes its workspace; B still shows (and edits) the first one.
  await openApp(a)
  const [titleInSecond] = await openTaskTitles(a)
  await a.locator('[role="checkbox"][aria-checked="false"]').first().click()
  await expect.poll(async () => (await readDb(a)).workspaces.find((w) => w.id === secondId)?.data.tasks.find((t) => t.title === titleInSecond)?.completed).toBe(true)

  await b.reload()
  await openApp(b)
  expect(await sessionWorkspace(b)).toBe(firstId)
  expect(await openTaskTitles(b)).toContain(titleInSecond)
  const first = (await readDb(b)).workspaces.find((w) => w.id === firstId)!
  expect(first.data.tasks.find((t) => t.title === titleInSecond)?.completed).toBe(false)

  // A new tab opens the workspace used last.
  const c = await context.newPage()
  await openApp(c)
  expect(await sessionWorkspace(c)).toBe(secondId)
})

test("A: separate browser profiles have separate workspaces", async ({ browser }) => {
  const one = await browser.newContext({ locale: "ru-RU" })
  const two = await browser.newContext({ locale: "ru-RU" })
  const p1 = await one.newPage()
  const p2 = await two.newPage()
  await openApp(p1)
  await openApp(p2)
  const [title] = await openTaskTitles(p1)
  await p1.locator('[role="checkbox"][aria-checked="false"]').first().click()
  await expect.poll(async () => (await readDb(p1)).workspaces[0].data.tasks.find((t) => t.title === title)?.completed).toBe(true)

  const db2 = await readDb(p2)
  expect(db2.workspaces).toHaveLength(1)
  expect(db2.workspaces[0].id).not.toBe((await readDb(p1)).workspaces[0].id)
  expect(db2.workspaces[0].data.tasks.find((t) => t.title === title)?.completed).toBe(false)
  await one.close()
  await two.close()
})

test("switching from the profile menu confirms it and never mixes data", async ({ page }) => {
  await openApp(page, "/settings")
  await page.getByRole("button", { name: "Новое пространство" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Новое пространство" }).click()
  await expect(page.getByText("Создано пространство «Демо-пространство 2»")).toBeVisible()

  await page.getByRole("button", { name: "Демо-профиль" }).first().click()
  await page.getByRole("menuitem", { name: "Пространства" }).click()
  await page.getByRole("menuitemradio", { name: "Демо-пространство 1" }).click()
  await expect(page.getByText("Открыто пространство «Демо-пространство 1»")).toBeVisible()
  await expect(page.getByText("Демо-пространство 1", { exact: true }).first()).toBeVisible()
})

test("reset in one tab resets only that workspace and closes forms in other tabs", async ({ context }) => {
  const a = await context.newPage()
  const b = await context.newPage()
  await openApp(a)
  await openApp(b)
  const before = (await readDb(a)).workspaces[0]

  await b.getByRole("button", { name: "Новая задача" }).first().click()
  await expect(b.getByRole("dialog")).toBeVisible()

  await a.getByRole("button", { name: "Сбросить демо" }).click()
  await a.getByRole("dialog").getByRole("button", { name: "Сбросить демо-данные" }).click()
  await expect(a.getByText(/Пространство «.*» сброшено/)).toBeVisible()

  await expect(b.getByRole("dialog")).toBeHidden()
  const after = await readDb(a)
  expect(after.workspaces).toHaveLength(1)
  expect(after.workspaces[0].id).toBe(before.id)
  expect(after.workspaces[0].origin).toBe("reset")
  expect(after.backups.map((x) => x.reason)).toContain("before-reset")
})

test("deleting a workspace needs confirmation and leaves the others intact", async ({ page }) => {
  await openApp(page, "/settings")
  const keep = (await readDb(page)).workspaces[0]
  await page.getByRole("button", { name: "Новое пространство" }).click()
  await page.getByLabel("Название").fill("Удаляемое")
  await page.getByRole("dialog").getByRole("button", { name: "Новое пространство" }).click()
  await expect(page.getByText("Создано пространство «Удаляемое»")).toBeVisible()

  // The only-workspace guard is off now; cancel first, then confirm.
  await page.getByRole("button", { name: "Удалить: Удаляемое" }).click()
  await expect(page.getByRole("dialog")).toContainText("Удалить «Удаляемое»?")
  await page.getByRole("dialog").getByRole("button", { name: "Отмена" }).click()
  expect((await readDb(page)).workspaces).toHaveLength(2)

  await page.getByRole("button", { name: "Удалить: Удаляемое" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Удалить пространство" }).click()
  await expect(page.getByText("Пространство «Удаляемое» удалено")).toBeVisible()
  const db = await readDb(page)
  expect(db.workspaces.map((w) => w.id)).toEqual([keep.id])
  expect(db.workspaces[0].revision).toBe(keep.revision)
  await expect(page.getByRole("button", { name: `Удалить: ${keep.name}` })).toBeDisabled()
})

test("Phase 1 data in meyrova:data is migrated once, with a backup, and the old key is kept", async ({ browser }) => {
  // Build a realistic Phase 1 document from a fresh demo.
  const scratch = await browser.newContext({ locale: "ru-RU" })
  const sp = await scratch.newPage()
  await openApp(sp)
  const seed = (await readDb(sp)).workspaces[0].data as unknown as globalThis.Record<string, unknown>
  await scratch.close()
  const v1 = {
    ...seed,
    version: 1,
    profile: { ...(seed.profile as object), name: "Тимур" },
    transactions: (seed.transactions as globalThis.Record<string, unknown>[])
      .filter((t) => t.type !== "transfer")
      .map((t) => {
        const legacy = { ...t }
        delete legacy.accountId
        delete legacy.toAccountId
        return legacy
      }),
  } as globalThis.Record<string, unknown>
  delete v1.accounts
  delete v1.budgets

  const context = await browser.newContext({ locale: "ru-RU" })
  const setup = await blankPage(context)
  await setup.evaluate((doc) => localStorage.setItem("meyrova:data", doc), JSON.stringify(v1))
  await setup.close()

  const page = await context.newPage()
  await openApp(page)
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Тимур")
  let db = await readDb(page)
  expect(db.workspaces).toHaveLength(1)
  const [ws] = db.workspaces
  expect(ws.origin).toBe("legacy-v1")
  expect(ws.data.accounts.map((a) => a.id)).toEqual(["acc_main"])
  expect(ws.data.tasks).toHaveLength((v1.tasks as unknown[]).length)
  expect(ws.data.transactions).toHaveLength((v1.transactions as unknown[]).length)
  expect(db.backups.map((b) => b.reason)).toEqual(["legacy"])
  expect(await page.evaluate(() => localStorage.getItem("meyrova:data"))).not.toBeNull()

  // A change after the import survives reloads; nothing is imported twice.
  const [title] = await openTaskTitles(page)
  await page.locator('[role="checkbox"][aria-checked="false"]').first().click()
  await expect.poll(async () => (await readDb(page)).workspaces[0].data.tasks.find((t) => t.title === title)?.completed).toBe(true)
  await page.reload()
  await openApp(page)
  db = await readDb(page)
  expect(db.workspaces).toHaveLength(1)
  expect(db.workspaces[0].id).toBe(ws.id)
  expect(db.workspaces[0].data.tasks.find((t) => t.title === title)?.completed).toBe(true)
  expect(db.backups).toHaveLength(1)
  await context.close()
})

test("a newer app version opening the database makes older tabs read-only", async ({ context }) => {
  const app = await context.newPage()
  await openApp(app)
  const before = (await readDb(app)).workspaces[0]

  // Simulate a newer deploy upgrading the database in another tab.
  const newer = await blankPage(context)
  await newer.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("meyrova", 2)
        open.onsuccess = () => {
          open.result.close()
          resolve()
        }
        open.onerror = () => reject(open.error)
      }),
  )
  await expect(app.getByRole("alert").filter({ hasText: "более новая версия" })).toBeVisible()

  await app.reload()
  await expect(app.getByRole("alert").filter({ hasText: "более новая версия" })).toBeVisible()
  const after = (await readDb(newer)).workspaces[0]
  expect(after.revision).toBe(before.revision)
})
