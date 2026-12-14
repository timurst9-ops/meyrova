import type { Page } from "@playwright/test"
import {
  addAccount,
  addBudget,
  addEntry,
  addTask,
  byName,
  createWorkspace,
  current,
  expect,
  freeCategory,
  openApp,
  readDb,
  sessionWorkspace,
  switchWorkspace,
  t,
  test,
} from "./helpers"

/** Everything a workspace was given in this test, by name/title. */
function contents(ws: Awaited<ReturnType<typeof current>>) {
  return {
    tasks: ws.data.tasks.map((x) => x.title),
    accounts: ws.data.accounts.map((x) => x.name),
    transactions: ws.data.transactions.map((x) => x.title),
    budgets: ws.data.budgets.map((x) => x.category),
  }
}

async function expectHidden(page: Page, texts: string[]) {
  for (const text of texts) await expect(page.getByText(text, { exact: true })).toHaveCount(0)
}

test("1. Alpha and Beta keep their own tasks, accounts, expenses and budgets", async ({ page }) => {
  await openApp(page)
  const original = await current(page)

  await createWorkspace(page, "Workspace Alpha")
  await openApp(page)
  await addTask(page, "Alpha: подготовить отчёт")
  await addAccount(page, { name: "Alpha Card", balance: 5_000_000 })
  await addEntry(page, { type: "expense", title: "Alpha: обед", amount: 120_000, account: "Alpha Card" })
  const alphaBudget = freeCategory((await current(page)).data)
  await addBudget(page, alphaBudget, 900_000)

  await createWorkspace(page, "Workspace Beta")
  await openApp(page)
  await addTask(page, "Beta: позвонить в банк")
  await addAccount(page, { name: "Beta Wallet", currency: "USD", balance: 300 })
  await addEntry(page, { type: "expense", title: "Beta: такси", amount: 20, account: "Beta Wallet" })

  const alpha = contents(await byName(page, "Workspace Alpha"))
  const beta = contents(await byName(page, "Workspace Beta"))
  const first = contents(await byName(page, original.name))

  // Alpha has its data and nothing of Beta.
  expect(alpha.tasks).toContain("Alpha: подготовить отчёт")
  expect(alpha.accounts).toContain("Alpha Card")
  expect(alpha.transactions).toContain("Alpha: обед")
  expect(alpha.budgets).toContain(alphaBudget)
  expect(alpha.tasks).not.toContain("Beta: позвонить в банк")
  expect(alpha.accounts).not.toContain("Beta Wallet")
  expect(alpha.transactions).not.toContain("Beta: такси")

  // Beta has its data and nothing of Alpha (including Alpha's budget).
  expect(beta.tasks).toContain("Beta: позвонить в банк")
  expect(beta.accounts).toContain("Beta Wallet")
  expect(beta.transactions).toContain("Beta: такси")
  expect(beta.tasks).not.toContain("Alpha: подготовить отчёт")
  expect(beta.accounts).not.toContain("Alpha Card")
  expect(beta.transactions).not.toContain("Alpha: обед")
  expect(beta.budgets).toEqual(original.data.budgets.map((b) => b.category))

  // The first workspace is untouched.
  expect(first).toEqual(contents(original))

  // UI of Beta shows none of Alpha's records…
  await openApp(page, "/tasks")
  await expect(page.getByText("Beta: позвонить в банк")).toBeVisible()
  await expectHidden(page, ["Alpha: подготовить отчёт"])
  await openApp(page, "/finance/accounts")
  await expect(page.getByText("Beta Wallet", { exact: true }).first()).toBeVisible()
  await expectHidden(page, ["Alpha Card"])
  await openApp(page, "/finance/transactions")
  await page.getByRole("searchbox", { name: t.txPage.search }).fill("Alpha")
  await expect(page.getByText(t.txPage.emptyFiltered)).toBeVisible()

  // …and Alpha's UI shows none of Beta's.
  await switchWorkspace(page, "Workspace Alpha")
  await openApp(page, "/tasks")
  await expect(page.getByText("Alpha: подготовить отчёт")).toBeVisible()
  await expectHidden(page, ["Beta: позвонить в банк"])
  await openApp(page, "/finance/accounts")
  await expect(page.getByText("Alpha Card", { exact: true }).first()).toBeVisible()
  await expectHidden(page, ["Beta Wallet"])
  await openApp(page, "/finance/budgets")
  await expect(page.getByLabel(new RegExp(`^${t.finance.category[alphaBudget]}: \\d+%$`))).toBeVisible()
})

test("2. tabs: own workspace per tab, kept on reload, live updates, no lost writes", async ({ context }) => {
  const a = await context.newPage()
  await openApp(a)
  await createWorkspace(a, "Workspace Alpha")
  await createWorkspace(a, "Workspace Beta")
  await switchWorkspace(a, "Workspace Alpha")
  const alphaId = (await byName(a, "Workspace Alpha")).id
  const betaId = (await byName(a, "Workspace Beta")).id

  // Tab B opens the last chosen workspace (Alpha), then switches to Beta.
  const b = await context.newPage()
  await openApp(b)
  expect(await sessionWorkspace(b)).toBe(alphaId)
  await switchWorkspace(b, "Workspace Beta")
  expect(await sessionWorkspace(b)).toBe(betaId)

  // A was not switched by B; both survive reloads.
  await openApp(a)
  expect(await sessionWorkspace(a)).toBe(alphaId)
  await a.reload()
  await b.reload()
  await openApp(a)
  await openApp(b)
  expect(await sessionWorkspace(a)).toBe(alphaId)
  expect(await sessionWorkspace(b)).toBe(betaId)
  await expect(a.getByRole("button", { name: t.topbar.account }).first()).toBeVisible()

  // A change in Alpha shows up live in another Alpha tab, not in Beta.
  const c = await context.newPage()
  await openApp(c, "/tasks")
  await switchWorkspace(c, "Workspace Alpha")
  await openApp(c, "/tasks")
  await openApp(b, "/tasks")
  await addTask(a, "Alpha: живое обновление")
  await expect(c.getByText("Alpha: живое обновление")).toBeVisible()
  await expect(b.getByText("Alpha: живое обновление")).toHaveCount(0)
  expect((await byName(a, "Workspace Beta")).data.tasks.map((x) => x.title)).not.toContain("Alpha: живое обновление")
})

test("2b. parallel edits of several entities in two tabs of one workspace are all kept", async ({ context }) => {
  const a = await context.newPage()
  const b = await context.newPage()
  await openApp(a)
  await openApp(b)
  const before = await current(a)
  const account = before.data.accounts.find((x) => x.currency === "UZS")!.name

  // Both tabs prepare a different form, then submit at the same moment.
  await a.getByRole("button", { name: t.topbar.create }).click()
  await a.getByRole("menuitem", { name: t.quick.task, exact: true }).click()
  await a.getByRole("dialog").locator("#task-title").fill("Параллельная задача")

  await b.getByRole("button", { name: t.topbar.create }).click()
  await b.getByRole("menuitem", { name: t.quick.expense, exact: true }).click()
  const bd = b.getByRole("dialog")
  await bd.locator("#tx-amount").fill("77000")
  await bd.locator("#tx-title").fill("Параллельный расход")
  await bd.locator("#tx-account").click()
  await b.getByRole("option", { name: new RegExp(account) }).click()

  await b.evaluate((label) => {
    new BroadcastChannel("race").onmessage = () => {
      const button = [...document.querySelectorAll('[role="dialog"] button[type="submit"]')].find((x) => x.textContent?.includes(label))
      ;(button as HTMLElement).click()
    }
  }, t.finance.addExpense)
  await a.evaluate((label) => {
    new BroadcastChannel("race").postMessage("go")
    const button = [...document.querySelectorAll('[role="dialog"] button[type="submit"]')].find((x) => x.textContent?.includes(label))
    ;(button as HTMLElement).click()
  }, t.tasks.add)

  // Then a burst: each tab toggles two different tasks as fast as possible.
  await openApp(a)
  await openApp(b)
  const open = before.data.tasks.filter((x) => !x.completed).map((x) => x.title)
  const burst = (page: Page, titles: string[]) =>
    page.evaluate((list) => {
      for (const title of list) (document.querySelector(`[aria-label*="«${title}»"][role="checkbox"]`) as HTMLElement | null)?.click()
    }, titles)
  const onScreenA = await a.$$eval('[role="checkbox"][aria-checked="false"]', (els) => els.map((e) => e.getAttribute("aria-label")!.replace(/^.*«(.*)».*$/, "$1")))
  const [x1, x2, y1, y2] = onScreenA.filter((title) => open.includes(title))
  await Promise.all([burst(a, [x1, x2]), burst(b, [y1, y2])])

  await expect
    .poll(async () => {
      const ws = await current(a)
      return {
        task: ws.data.tasks.some((x) => x.title === "Параллельная задача"),
        expense: ws.data.transactions.some((x) => x.title === "Параллельный расход" && x.amount === 77_000),
        toggled: [x1, x2, y1, y2].map((title) => ws.data.tasks.find((x) => x.title === title)?.completed),
      }
    })
    .toEqual({ task: true, expense: true, toggled: [true, true, true, true] })

  // Both tabs converge on the stored state.
  const stored = await current(a)
  await expect.poll(() => b.locator('[role="checkbox"][aria-checked="true"]').count()).toBe(await a.locator('[role="checkbox"][aria-checked="true"]').count())
  expect(stored.revision).toBeGreaterThanOrEqual(before.revision + 6)
})

test("3. separate browser profiles: own demo, own data, kept after reload", async ({ newProfile }) => {
  const one = await (await newProfile()).newPage()
  const two = await (await newProfile()).newPage()
  await openApp(one)
  await openApp(two)

  // Initial demo is created once per profile.
  const db1 = await readDb(one)
  const db2 = await readDb(two)
  expect(db1.workspaces).toHaveLength(1)
  expect(db2.workspaces).toHaveLength(1)
  expect(db1.workspaces[0].origin).toBe("seed")
  expect(db1.workspaces[0].id).not.toBe(db2.workspaces[0].id)

  await addTask(one, "Только в профиле 1")
  await addAccount(one, { name: "Profile One Card", balance: 1_000 })
  await one.reload()
  await openApp(one, "/finance/accounts")
  await expect(one.getByText("Profile One Card", { exact: true }).first()).toBeVisible()
  expect((await readDb(one)).workspaces).toHaveLength(1)

  await two.reload()
  await openApp(two, "/finance/accounts")
  await expect(two.getByText("Profile One Card", { exact: true })).toHaveCount(0)
  const after2 = await readDb(two)
  expect(after2.workspaces).toHaveLength(1)
  expect(after2.workspaces[0].data.tasks.map((x) => x.title)).not.toContain("Только в профиле 1")
  expect(after2.workspaces[0].revision).toBe(db2.workspaces[0].revision)
})

test("5. reset and deletion affect only the chosen workspace (even the open one)", async ({ page }) => {
  await openApp(page)
  await createWorkspace(page, "Workspace Alpha")
  await openApp(page)
  await addTask(page, "Alpha: должна пережить сброс Beta")
  await createWorkspace(page, "Workspace Beta")
  await openApp(page)
  await addTask(page, "Beta: исчезнет при сбросе")
  const alphaBefore = await byName(page, "Workspace Alpha")

  // Reset Beta (the open one).
  await page.getByRole("button", { name: t.demo.reset }).click()
  await expect(page.getByRole("dialog")).toContainText("Workspace Beta")
  await page.getByRole("dialog").getByRole("button", { name: t.profile.resetDemo }).click()
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: "Пространство «Workspace Beta» сброшено" })).toBeVisible()
  const beta = await byName(page, "Workspace Beta")
  expect(beta.origin).toBe("reset")
  expect(beta.data.tasks.map((x) => x.title)).not.toContain("Beta: исчезнет при сбросе")
  const alphaAfterReset = await byName(page, "Workspace Alpha")
  expect(alphaAfterReset.revision).toBe(alphaBefore.revision)
  expect(alphaAfterReset.data).toEqual(alphaBefore.data)

  // Delete the open workspace (Beta): the tab moves to another one, Alpha intact.
  await openApp(page, "/settings")
  await page.getByRole("button", { name: `${t.workspace.delete}: Workspace Beta` }).click()
  await page.getByRole("dialog").getByRole("button", { name: t.workspace.deleteConfirm }).click()
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: "Пространство «Workspace Beta» удалено" })).toBeVisible()
  await expect(page.locator('[data-workspace-status="ready"]')).toBeVisible()
  const db = await readDb(page)
  expect(db.workspaces.map((w) => w.name)).not.toContain("Workspace Beta")
  expect(db.backups.some((b) => b.workspaceId === beta.id)).toBe(false)
  expect((await byName(page, "Workspace Alpha")).data).toEqual(alphaBefore.data)
  expect((await current(page)).name).not.toBe("Workspace Beta")
})
