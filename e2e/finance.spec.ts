import type { Page } from "@playwright/test"
import {
  DEMO_RATES_TO_UZS,
  EMPTY_FILTERS,
  accountBalances,
  filterTransactions,
  getAccountSummaries,
  getBudgetStatuses,
} from "../src/lib/finance"
import {
  addAccount,
  addBudget,
  addEntry,
  choose,
  current,
  dialog,
  digits,
  expect,
  freeCategory,
  openApp,
  openTransfer,
  t,
  test,
  toast,
} from "./helpers"

const card = (page: Page, name: string) =>
  page.locator("div.shadow-card").filter({ has: page.locator("p.font-medium", { hasText: new RegExp(`^${name}$`) }) })

async function balanceOf(page: Page, name: string): Promise<number> {
  const ws = await current(page)
  const account = ws.data.accounts.find((a) => a.name === name)!
  return accountBalances(ws.data.accounts, ws.data.transactions).get(account.id)!
}

/** The big numbers of the summary cards, in page order. */
const summaryValues = async (page: Page) => (await page.locator("main p[title]").allTextContents()).map(digits)

async function openAccountAction(page: Page, name: string, action: string) {
  await openApp(page, "/finance/accounts")
  await page.getByRole("button", { name: `${t.accounts.actions}: ${name}` }).click()
  await page.getByRole("menuitem", { name: action }).click()
  await expect(dialog(page)).toBeVisible()
}

test("accounts in UZS, USD and EUR; fixed demo rates; create and edit", async ({ page }) => {
  await openApp(page)
  await addAccount(page, { name: "Sum Test", balance: 2_000_000 })
  await addAccount(page, { name: "Dollar Test", currency: "USD", balance: 1_000 })
  await addAccount(page, { name: "Euro Test", currency: "EUR", balance: 500 })

  const ws = await current(page)
  const byName = (n: string) => ws.data.accounts.find((a) => a.name === n)!
  expect([byName("Sum Test").currency, byName("Dollar Test").currency, byName("Euro Test").currency]).toEqual(["UZS", "USD", "EUR"])
  expect(await balanceOf(page, "Dollar Test")).toBe(1_000)
  expect(await balanceOf(page, "Euro Test")).toBe(500)

  // Cards show the native balance and the UZS equivalent at the demo rate.
  await expect(card(page, "Dollar Test").locator("p.text-2xl")).toHaveText(/1[\s,.  ]?000/)
  expect(digits(await card(page, "Dollar Test").getByText(/^≈/).textContent())).toBe(String(1_000 * DEMO_RATES_TO_UZS.USD))
  expect(digits(await card(page, "Euro Test").getByText(/^≈/).textContent())).toBe(String(500 * DEMO_RATES_TO_UZS.EUR))
  await expect(card(page, "Sum Test").getByText(/^≈/)).toHaveCount(0)

  // Total in UZS uses the same fixed rates; the note says so explicitly.
  const total = getAccountSummaries(ws.data).totalUZS
  expect(digits(await page.locator("p.text-3xl").first().textContent())).toBe(String(total))
  const note = page.getByText(/Фиксированный демо-курс/)
  await expect(note).toContainText("не рыночный")
  expect(digits(await note.textContent())).toContain(`${DEMO_RATES_TO_UZS.USD}`)
  expect(digits(await note.textContent())).toContain(`${DEMO_RATES_TO_UZS.EUR}`)

  // Edit: rename and set a new balance; history stays, balance follows.
  await openAccountAction(page, "Dollar Test", t.txPage.edit)
  await dialog(page).locator("#acc-name").fill("Dollar Main")
  await dialog(page).locator("#acc-balance").fill("1500")
  await dialog(page).getByRole("button", { name: t.txPage.saveChanges }).click()
  await toast(page, t.accounts.updated)
  expect(await balanceOf(page, "Dollar Main")).toBe(1_500)

  await addEntry(page, { type: "expense", title: "Dollar expense", amount: 200, account: "Dollar Main" })
  expect(await balanceOf(page, "Dollar Main")).toBe(1_300)
  await openApp(page, "/finance/accounts")
  await expect(card(page, "Dollar Main").locator("p.text-2xl")).toHaveText(/1[\s,.  ]?300/)

  // Currency is locked once the account has operations.
  await openAccountAction(page, "Dollar Main", t.txPage.edit)
  await expect(dialog(page).locator("#acc-currency")).toBeDisabled()
})

test("income and expense update balances; edits recalculate; filters and search", async ({ page }) => {
  await openApp(page)
  const account = (await current(page)).data.accounts.find((a) => a.currency === "UZS")!.name
  const start = await balanceOf(page, account)

  await addEntry(page, { type: "income", title: "QA доход премия", amount: 2_000_000, account })
  await addEntry(page, { type: "expense", title: "QA расход такси", amount: 150_000, account, category: t.finance.category.transport })
  expect(await balanceOf(page, account)).toBe(start + 2_000_000 - 150_000)

  // Edit the expense from the transactions page.
  await openApp(page, "/finance/transactions")
  const search = page.getByRole("searchbox", { name: t.txPage.search })
  await search.fill("QA")
  await expect(page.getByText("Найдено: 2")).toBeVisible()
  await page.getByRole("button", { name: `${t.txPage.actions}: QA расход такси` }).click()
  await page.getByRole("menuitem", { name: t.txPage.edit }).click()
  await dialog(page).locator("#tx-amount").fill("180000")
  await dialog(page).getByRole("button", { name: t.txPage.saveChanges }).click()
  await toast(page, t.txPage.updated)
  expect(await balanceOf(page, account)).toBe(start + 2_000_000 - 180_000)

  // Search narrows to one; filters match the same rules as the data layer.
  const ws = await current(page)
  await search.fill("такси")
  const taxi = filterTransactions(ws.data.transactions, { ...EMPTY_FILTERS, query: "такси" }).length
  expect(taxi).toBeGreaterThanOrEqual(1)
  await expect(page.getByText(`Найдено: ${taxi}`)).toBeVisible()
  await expect(page.getByText("QA расход такси").first()).toBeVisible()
  await search.fill("")

  await choose(page, page.getByRole("combobox", { name: t.finance.type }), t.txPage.typeTransfer)
  const transfers = filterTransactions(ws.data.transactions, { ...EMPTY_FILTERS, type: "transfer" }).length
  await expect(page.getByText(`Найдено: ${transfers}`)).toBeVisible()

  await choose(page, page.getByRole("combobox", { name: t.finance.type }), t.finance.expenses)
  await choose(page, page.getByRole("combobox", { name: t.finance.fieldCategory }), t.finance.category.transport)
  const accountId = ws.data.accounts.find((a) => a.name === account)!.id
  await choose(page, page.getByRole("combobox", { name: t.txPage.fieldAccount }), account)
  const expected = filterTransactions(ws.data.transactions, { ...EMPTY_FILTERS, type: "expense", category: "transport", accountId }).length
  await expect(page.getByText(`Найдено: ${expected}`)).toBeVisible()
  await expect(page.getByText("QA расход такси").first()).toBeVisible()

  await page.getByRole("button", { name: t.txPage.reset, exact: true }).click()
  await expect(page.getByText(`Найдено: ${ws.data.transactions.length}`)).toBeVisible()
})

test("transfers: both balances change, totals and analytics do not; invalid transfers are refused", async ({ page }) => {
  await openApp(page)
  await addAccount(page, { name: "Копилка QA", balance: 0 })
  await addAccount(page, { name: "Dollar QA", currency: "USD", balance: 100 })
  const ws0 = await current(page)
  const from = ws0.data.accounts.find((a) => a.currency === "UZS" && a.name !== "Копилка QA")!.name
  const fromStart = await balanceOf(page, from)

  await openApp(page, "/finance")
  const overviewBefore = await summaryValues(page)
  await openApp(page, "/finance/analytics")
  const analyticsBefore = await summaryValues(page)

  // Valid transfer.
  await openApp(page)
  const d = await openTransfer(page, from, "Копилка QA", 300_000)
  await d.getByRole("button", { name: t.transfer.submit }).click()
  await toast(page, t.transfer.created)
  expect(await balanceOf(page, from)).toBe(fromStart - 300_000)
  expect(await balanceOf(page, "Копилка QA")).toBe(300_000)
  const ws1 = await current(page)
  expect(ws1.data.transactions.filter((x) => x.type === "transfer").length).toBe(ws0.data.transactions.filter((x) => x.type === "transfer").length + 1)

  // Income/expenses are unchanged (overview: total, income, expenses, month balance).
  await openApp(page, "/finance")
  const overviewAfter = await summaryValues(page)
  expect(overviewAfter.slice(1)).toEqual(overviewBefore.slice(1))
  expect(overviewAfter[0]).toBe(overviewBefore[0]) // total across own accounts is the same
  await openApp(page, "/finance/analytics")
  const analyticsAfter = await summaryValues(page)
  expect(analyticsAfter.slice(0, 3)).toEqual(analyticsBefore.slice(0, 3))
  await expect(page.getByText(t.analytics.transfersExcluded)).toBeVisible()

  // Same account cannot be chosen as the destination.
  await openApp(page)
  await page.getByRole("button", { name: t.topbar.create }).click()
  await page.getByRole("menuitem", { name: t.transfer.action, exact: true }).click()
  await choose(page, dialog(page).locator("#tr-from"), new RegExp(from))
  await dialog(page).locator("#tr-to").click()
  await expect(page.getByRole("option", { name: new RegExp(from) })).toHaveAttribute("aria-disabled", "true")
  await page.keyboard.press("Escape")

  // Insufficient funds.
  const available = await balanceOf(page, "Копилка QA")
  await dialog(page).locator("#tr-amount").fill(String(available + 1))
  await choose(page, dialog(page).locator("#tr-from"), /Копилка QA/)
  await choose(page, dialog(page).locator("#tr-to"), new RegExp(from))
  await dialog(page).getByRole("button", { name: t.transfer.submit }).click()
  await expect(dialog(page).getByText(/Недостаточно средств/)).toBeVisible()

  // Different currencies.
  await choose(page, dialog(page).locator("#tr-to"), /Dollar QA/)
  await dialog(page).locator("#tr-amount").fill("1000")
  await dialog(page).getByRole("button", { name: t.transfer.submit }).click()
  await expect(dialog(page).getByText(t.financeErrors.currencyMismatch)).toBeVisible()
  await page.keyboard.press("Escape")

  const ws2 = await current(page)
  expect(ws2.data.transactions.length).toBe(ws1.data.transactions.length)
  expect(ws2.revision).toBe(ws1.revision)
})

test("deleting an account removes its operations only after confirmation (with undo)", async ({ page }) => {
  await openApp(page)
  await addAccount(page, { name: "Удаляемый QA", balance: 1_000_000 })
  const other = (await current(page)).data.accounts.find((a) => a.currency === "UZS" && a.name !== "Удаляемый QA")!.name
  await addEntry(page, { type: "expense", title: "QA del 1", amount: 10_000, account: "Удаляемый QA" })
  await addEntry(page, { type: "income", title: "QA del 2", amount: 20_000, account: "Удаляемый QA" })
  const tr = await openTransfer(page, "Удаляемый QA", other, 50_000)
  await tr.getByRole("button", { name: t.transfer.submit }).click()
  await toast(page, t.transfer.created)

  const before = await current(page)
  const id = before.data.accounts.find((a) => a.name === "Удаляемый QA")!.id
  const related = before.data.transactions.filter((x) => x.accountId === id || x.toAccountId === id)
  expect(related).toHaveLength(3)
  const otherBefore = await balanceOf(page, other)

  // Cancel keeps everything.
  await openAccountAction(page, "Удаляемый QA", t.accounts.delete)
  await expect(dialog(page)).toContainText("связанные операции: 3")
  await dialog(page).getByRole("button", { name: t.common.cancel }).click()
  expect((await current(page)).revision).toBe(before.revision)

  // Confirm deletes the account and exactly its operations.
  await openAccountAction(page, "Удаляемый QA", t.accounts.delete)
  await dialog(page).getByRole("button", { name: t.accounts.delete }).click()
  await toast(page, t.accounts.deleted)
  const after = await current(page)
  expect(after.data.accounts.some((a) => a.id === id)).toBe(false)
  expect(after.data.transactions).toHaveLength(before.data.transactions.length - 3)
  expect(after.data.transactions.some((x) => x.accountId === id || x.toAccountId === id)).toBe(false)
  expect(await balanceOf(page, other)).toBe(otherBefore - 50_000) // the incoming transfer is gone

  // Undo restores account and operations.
  await page.locator("[data-sonner-toast]").filter({ hasText: t.accounts.deleted }).getByRole("button", { name: t.tasks.undo }).click()
  await expect.poll(async () => (await current(page)).data.transactions.length).toBe(before.data.transactions.length)
  expect(await balanceOf(page, "Удаляемый QA")).toBe(1_000_000 - 10_000 + 20_000 - 50_000)
})

test("budgets: correct status, 80% warning and 100% exceeded alerts", async ({ page }) => {
  await openApp(page)
  const ws = await current(page)
  const category = freeCategory(ws.data)
  const label = t.finance.category[category]
  const account = ws.data.accounts.find((a) => a.currency === "UZS")!.name

  // Spending already recorded this month in that category.
  const probe = getBudgetStatuses({ ...ws.data, budgets: [...ws.data.budgets, { category, limit: 1 }] }, new Date())
  const spent = probe.categories.find((s) => s.category === category)!.spent
  const limit = spent + 1_000_000
  await addBudget(page, category, limit)
  await expect(page.getByLabel(`${label}: ${Math.round((spent / limit) * 100)}%`)).toBeVisible()

  // Cross 80%.
  const toWarning = Math.ceil(limit * 0.85) - spent
  await openApp(page)
  await addEntry(page, { type: "expense", title: "QA бюджет 85%", amount: toWarning, account, category: label })
  await toast(page, t.budgets.alertWarning)

  // Cross 100%.
  const toExceed = limit - (spent + toWarning) + 50_000
  await addEntry(page, { type: "expense", title: "QA бюджет 100%", amount: toExceed, account, category: label })
  await toast(page, t.budgets.alertExceeded)

  const after = await current(page)
  const status = getBudgetStatuses(after.data, new Date()).categories.find((s) => s.category === category)!
  expect(status.level).toBe("exceeded")
  expect(status.spent).toBe(spent + toWarning + toExceed)
  const titles = after.data.notifications.filter((n) => n.body.startsWith(label)).map((n) => n.title)
  expect(titles).toEqual(expect.arrayContaining([t.budgets.alertWarning, t.budgets.alertExceeded]))

  await openApp(page, "/finance/budgets")
  await expect(page.getByLabel(`${label}: ${status.percent}%`)).toBeVisible()
  // The row states the overspend amount.
  const row = page.locator("li, div").filter({ has: page.getByLabel(`${label}: ${status.percent}%`) }).last()
  await expect(row).toContainText("Перерасход")
  expect(digits(await row.textContent())).toContain(String(-status.remaining))
})
