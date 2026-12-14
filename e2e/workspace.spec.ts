import { expect, test, type Page } from "@playwright/test"

const WORKSPACE_KEY = "meyrova:workspace"
const LEGACY_KEY = "meyrova:data"

type Envelope = {
  workspaceId: string
  revision: number
  dataVersion: number
  origin: unknown
  lineage: string[]
  data: {
    tasks: { title: string; completed: boolean }[]
    accounts: { id: string }[]
    profile: { name: string }
  }
}

const envelope = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), WORKSPACE_KEY) as Promise<Envelope>

async function openApp(page: Page, path = "/") {
  await page.goto(path)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await page.locator('[role="checkbox"]').first().waitFor()
}

const openTaskTitles = (page: Page) =>
  page.$$eval('[role="checkbox"][aria-checked="false"]', (els) =>
    els.map((el) => (el.getAttribute("aria-label") ?? "").replace(/^.*«(.*)».*$/, "$1")),
  )

test("two tabs completing different tasks at the same moment keep both changes", async ({ context }) => {
  const a = await context.newPage()
  const b = await context.newPage()
  await openApp(a)
  await openApp(b)
  const [first, second] = await openTaskTitles(a)

  // B clicks as soon as A announces its click: before B receives A's storage event.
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
      const tasks = (await envelope(a)).data.tasks
      return [first, second].map((title) => tasks.find((t) => t.title === title)?.completed)
    })
    .toEqual([true, true])
  // Both tabs converge on the same document.
  await expect.poll(async () => (await openTaskTitles(b)).includes(first)).toBe(false)
  await expect.poll(async () => (await openTaskTitles(a)).includes(second)).toBe(false)
})

test("a write from another tab is not lost when this tab missed the storage event", async ({ page }) => {
  await openApp(page)
  // Another tab adds an account; no storage event reaches this page (same-page write).
  await page.evaluate((key) => {
    const env = JSON.parse(localStorage.getItem(key)!)
    env.data.accounts.push({ id: "acc_other_tab", name: "Other tab", type: "cash", currency: "UZS", openingBalance: 0, createdAt: new Date().toISOString() })
    env.revision += 1
    env.lineage.push("write-from-other-tab")
    localStorage.setItem(key, JSON.stringify(env))
  }, WORKSPACE_KEY)

  await page.locator('[role="checkbox"][aria-checked="false"]').first().click()
  await expect.poll(async () => (await envelope(page)).data.accounts.some((a) => a.id === "acc_other_tab")).toBe(true)
})

test("an old-version tab writing the legacy key cannot overwrite the workspace", async ({ context }) => {
  const app = await context.newPage()
  const oldTab = await context.newPage()
  await openApp(app)
  const before = await envelope(app)

  // Simulates a Phase 1 tab: it keeps writing its own seed to the legacy key.
  await oldTab.goto("/not-a-page-legacy-tab")
  await oldTab.evaluate((key) => {
    for (let i = 0; i < 20; i++) localStorage.setItem(key, JSON.stringify({ version: 1, profile: { name: `old ${i}` }, tasks: [], transactions: [], events: [], notifications: [], chat: [] }))
  }, LEGACY_KEY)

  await app.locator('[role="checkbox"][aria-checked="false"]').first().click()
  const after = await envelope(app)
  expect(after.workspaceId).toBe(before.workspaceId)
  expect(after.data.profile.name).toBe(before.data.profile.name)
  expect(after.data.accounts).toHaveLength(before.data.accounts.length)
  await expect(app.getByRole("heading", { level: 1 })).toContainText(before.data.profile.name)
})

test("reset in one tab closes a form open in another tab", async ({ context }) => {
  const a = await context.newPage()
  const b = await context.newPage()
  await openApp(a)
  await openApp(b)
  const oldId = (await envelope(a)).workspaceId

  await b.getByRole("button", { name: "Новая задача" }).click()
  await expect(b.getByRole("dialog")).toBeVisible()

  await a.getByRole("button", { name: "Сбросить демо" }).click()
  await a.getByRole("dialog").getByRole("button", { name: "Сбросить демо-данные" }).click()

  await expect.poll(async () => (await envelope(a)).workspaceId).not.toBe(oldId)
  await expect(b.getByRole("dialog")).toBeHidden()
})

test("separate browser profiles have isolated workspaces", async ({ browser }) => {
  const one = await browser.newContext({ locale: "ru-RU" })
  const two = await browser.newContext({ locale: "ru-RU" })
  const p1 = await one.newPage()
  const p2 = await two.newPage()
  await openApp(p1)
  await openApp(p2)
  const [title] = await openTaskTitles(p1)
  await p1.locator('[role="checkbox"][aria-checked="false"]').first().click()

  expect((await envelope(p1)).workspaceId).not.toBe((await envelope(p2)).workspaceId)
  await p2.reload()
  await openApp(p2)
  expect((await envelope(p2)).data.tasks.find((t) => t.title === title)?.completed).toBe(false)
  await one.close()
  await two.close()
})

test("Phase 1 data is migrated once on first load, with a backup", async ({ page }) => {
  await openApp(page)
  await page.evaluate(
    ({ ws, legacy }) => {
      const env = JSON.parse(localStorage.getItem(ws)!)
      const d = env.data
      const v1 = {
        ...d,
        version: 1,
        profile: { ...d.profile, name: "Тимур" },
        transactions: d.transactions
          .filter((t: { type: string }) => t.type !== "transfer")
          .map((t: Record<string, unknown>) => {
            const legacy = { ...t }
            delete legacy.accountId
            delete legacy.toAccountId
            return legacy
          }),
      }
      delete v1.accounts
      delete v1.budgets
      localStorage.clear()
      localStorage.setItem(legacy, JSON.stringify(v1))
    },
    { ws: WORKSPACE_KEY, legacy: LEGACY_KEY },
  )
  await openApp(page)
  const env = await envelope(page)
  expect(env.origin).toBe(1)
  expect(env.data.profile.name).toBe("Тимур")
  expect(env.data.accounts.map((a) => a.id)).toEqual(["acc_main"])
  const backups = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("meyrova:backup:")))
  expect(backups).toHaveLength(1)

  await page.reload()
  await openApp(page)
  expect((await envelope(page)).workspaceId).toBe(env.workspaceId) // not imported twice
})

test("data from a newer app version makes the tab read-only instead of overwriting it", async ({ page }) => {
  await openApp(page)
  const newer = await page.evaluate((key) => {
    const env = JSON.parse(localStorage.getItem(key)!)
    env.dataVersion = 99
    const raw = JSON.stringify(env)
    localStorage.setItem(key, raw)
    return raw
  }, WORKSPACE_KEY)
  await page.reload()
  await expect(page.getByRole("alert").filter({ hasText: "более новая версия" })).toBeVisible()
  await page.locator('[role="checkbox"][aria-checked="false"]').first().click()
  expect(await page.evaluate((key) => localStorage.getItem(key), WORKSPACE_KEY)).toBe(newer)
})
