import { addAccount, createWorkspace, current, expect, openApp, readDb, switchWorkspace, t, test } from "./helpers"

/** Every route with the heading it must show. */
const PAGES: [path: string, heading: string][] = [
  ["/", ""], // greeting depends on the time of day
  ["/tasks", t.tasks.title],
  ["/calendar", t.calendar.title],
  ["/finance", t.finance.title],
  ["/finance/transactions", t.txPage.title],
  ["/finance/accounts", t.accounts.title],
  ["/finance/budgets", t.budgets.title],
  ["/finance/analytics", t.analytics.title],
  ["/assistant", t.assistant.title],
  ["/settings", t.settings.title],
  ["/goals", t.goals.title],
]

test("every page loads directly (SSR + hydration) without errors and without writing data", async ({ page, errors }) => {
  await openApp(page)
  const before = await readDb(page)
  for (const [path, heading] of PAGES) {
    await openApp(page, path)
    if (heading) await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading)
    await expect(page.getByText(/Application error|Unhandled Runtime Error/)).toHaveCount(0)
    expect(errors, `errors on ${path}`).toEqual([])
  }
  // Opening pages only reads: nothing was written.
  const after = await readDb(page)
  expect(after.workspaces.map((w) => w.revision)).toEqual(before.workspaces.map((w) => w.revision))
  expect(after.backups).toHaveLength(before.backups.length)
})

test("client-side navigation through all sections in two workspaces", async ({ page, errors }) => {
  await openApp(page)
  await addAccount(page, { name: "Только в первом", balance: 1_000 })
  await createWorkspace(page, "Второе QA")

  for (const workspace of ["Второе QA", (await readDb(page)).workspaces[0].name]) {
    await switchWorkspace(page, workspace)
    await openApp(page)
    const nav = page.getByRole("navigation", { name: t.nav.mainNavigation }).first()
    for (const [label, heading] of [
      [t.nav.tasks, t.tasks.title],
      [t.nav.calendar, t.calendar.title],
      [t.nav.finance, t.finance.title],
      [t.nav.goals, t.goals.title],
      [t.nav.assistant, t.assistant.title],
      [t.nav.settings, t.settings.title],
    ]) {
      await nav.getByRole("link", { name: label }).click()
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading)
    }
    await nav.getByRole("link", { name: t.nav.finance }).click()
    const sections = page.getByRole("navigation", { name: t.financeNav.label })
    for (const [label, heading] of [
      [t.financeNav.transactions, t.txPage.title],
      [t.financeNav.accounts, t.accounts.title],
      [t.financeNav.budgets, t.budgets.title],
      [t.financeNav.analytics, t.analytics.title],
    ]) {
      await sections.getByRole("link", { name: label }).click()
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading)
    }
    // Accounts page of each workspace shows only its own accounts.
    await sections.getByRole("link", { name: t.financeNav.accounts }).click()
    await expect(page.locator('[data-workspace-status="ready"]')).toBeVisible()
    const own = (await current(page)).data.accounts.map((a) => a.name)
    if (own.includes("Только в первом")) await expect(page.getByText("Только в первом", { exact: true }).first()).toBeVisible()
    else await expect(page.getByText("Только в первом", { exact: true })).toHaveCount(0)
    expect(errors, `errors in ${workspace}`).toEqual([])
  }
})

test("switching workspaces on a data page never shows the other workspace's records", async ({ page }) => {
  await openApp(page)
  await addAccount(page, { name: "Маркер первого", balance: 1_000 })
  const firstName = (await current(page)).name
  await createWorkspace(page, "Без маркера")
  await openApp(page, "/finance/accounts")

  // Watch the DOM: once a switch has started (status leaves "ready"), the
  // marker of the first workspace must not appear in the target workspace.
  await page.evaluate(() => {
    const w = window as unknown as { __leak: boolean; __armed: boolean; __switching: boolean }
    w.__leak = false
    w.__armed = false
    w.__switching = false
    new MutationObserver(() => {
      const status = document.querySelector("[data-workspace-status]")?.getAttribute("data-workspace-status")
      if (w.__armed && status !== "ready") w.__switching = true
      if (w.__switching && document.body.innerText.includes("Маркер первого")) w.__leak = true
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true })
  })
  await page.getByRole("button", { name: t.topbar.account }).first().click()
  await page.getByRole("menuitem", { name: t.workspace.list }).click()
  await page.getByRole("menuitemradio", { name: firstName }).click()
  await expect(page.getByText("Маркер первого", { exact: true }).first()).toBeVisible()

  await page.evaluate(() => ((window as unknown as { __armed: boolean }).__armed = true))
  await page.getByRole("button", { name: t.topbar.account }).first().click()
  await page.getByRole("menuitem", { name: t.workspace.list }).click()
  await page.getByRole("menuitemradio", { name: "Без маркера" }).click()
  await expect(page.locator('[data-workspace-status="ready"]')).toBeVisible()
  await expect(page.getByText("Маркер первого", { exact: true })).toHaveCount(0)
  const watch = await page.evaluate(() => {
    const w = window as unknown as { __leak: boolean; __switching: boolean }
    return { leak: w.__leak, switching: w.__switching }
  })
  expect(watch).toEqual({ switching: true, leak: false }) // the observer saw the switch, and no leak
})

test("assistant answers in the workspace it was asked in", async ({ page }) => {
  await openApp(page, "/assistant")
  const input = page.getByRole("textbox").first()
  await input.fill("Сколько я потратил в этом месяце?")
  await input.press("Enter")
  await expect.poll(async () => (await current(page)).data.chat.filter((m) => m.role === "assistant").length).toBeGreaterThanOrEqual(1)
  const ws = await current(page)
  expect(ws.data.chat.map((m) => m.role)).toEqual(expect.arrayContaining(["user", "assistant"]))
})
