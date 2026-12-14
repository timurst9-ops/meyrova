import { test as base, expect, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test"
import { ru } from "../src/i18n/dictionaries/ru"
import type { AppData, ExpenseCategory } from "../src/types"

export { expect }
export const t = ru

export interface WorkspaceRow {
  id: string
  name: string
  revision: number
  origin: string
  epoch: string
  dataVersion: number
  data: AppData
}
export interface BackupRow {
  key: string
  reason: string
  workspaceId: string
}

/* --------------------------- error tracking --------------------------- */

/** Console errors that are not app failures (none so far; keep the list explicit). */
const IGNORED: RegExp[] = []

/** Records JS errors, React/hydration errors (console.error) and failed IndexedDB calls. */
export function watchErrors(target: BrowserContext | Page, errors: string[]) {
  const watch = (page: Page) => {
    page.on("pageerror", (e) => errors.push(`[pageerror ${page.url()}] ${e.message}`))
    page.on("console", (m) => {
      if (m.type() !== "error") return
      const text = m.text()
      if (!IGNORED.some((re) => re.test(text))) errors.push(`[console ${page.url()}] ${text}`)
    })
  }
  if ("pages" in target) {
    target.pages().forEach(watch)
    target.on("page", watch)
  } else watch(target)
}

/** `errors` is collected for every page of the test's context and must stay empty. */
export const test = base.extend<{ errors: string[]; newProfile: () => Promise<BrowserContext> }>({
  errors: [
    async ({ context }, provide) => {
      const errors: string[] = []
      watchErrors(context, errors)
      await provide(errors)
      expect(errors, "browser errors during the test").toEqual([])
    },
    { auto: true },
  ],
  /** A separate browser profile (own IndexedDB), error-tracked too. */
  newProfile: async ({ browser, errors }, provide) => {
    const created: BrowserContext[] = []
    await provide(async () => {
      const ctx = await newProfile(browser)
      watchErrors(ctx, errors)
      created.push(ctx)
      return ctx
    })
    for (const ctx of created) await ctx.close()
  },
})

export function newProfile(browser: Browser) {
  return browser.newContext({ locale: "ru-RU", viewport: { width: 1280, height: 900 } })
}

/* ------------------------------ storage ------------------------------ */

/** Reads the profile's database without ever creating it. */
export function readDb(page: Page): Promise<{ workspaces: WorkspaceRow[]; backups: BackupRow[] }> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open("meyrova")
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

export const sessionWorkspace = (page: Page) => page.evaluate(() => sessionStorage.getItem("meyrova:session-workspace"))

/** The workspace record this tab shows. */
export async function current(page: Page): Promise<WorkspaceRow> {
  const id = await sessionWorkspace(page)
  const ws = (await readDb(page)).workspaces.find((w) => w.id === id)
  if (!ws) throw new Error(`workspace ${id} not found`)
  return ws
}

export async function byName(page: Page, name: string): Promise<WorkspaceRow> {
  const ws = (await readDb(page)).workspaces.find((w) => w.name === name)
  if (!ws) throw new Error(`workspace ${name} not found`)
  return ws
}

/* ----------------------------- navigation ---------------------------- */

/** Opens a page and waits until the workspace data is loaded. */
export async function openApp(page: Page, path = "/") {
  await page.goto(path)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.locator('[data-workspace-status="ready"]')).toBeVisible()
}

/** A same-origin page without the app, to prepare storage before the app runs. */
export async function blankPage(context: BrowserContext): Promise<Page> {
  const page = await context.newPage()
  await page.route("**/__blank", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>blank</title>" }))
  await page.goto("/__blank")
  return page
}

export const dialog = (page: Page) => page.getByRole("dialog")

/** Picks an option of a Radix Select. */
export async function choose(page: Page, trigger: Locator, option: string | RegExp) {
  await trigger.click()
  await page.getByRole("option", { name: option }).click()
}

export async function toast(page: Page, text: string | RegExp) {
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: text }).first()).toBeVisible()
}

async function quickAdd(page: Page, item: string) {
  await page.getByRole("button", { name: t.topbar.create }).click()
  await page.getByRole("menuitem", { name: item, exact: true }).click()
  await expect(dialog(page)).toBeVisible()
}

/* ------------------------------ workspaces --------------------------- */

export async function createWorkspace(page: Page, name: string) {
  await openApp(page, "/settings")
  await page.getByRole("button", { name: t.workspace.create }).click()
  await dialog(page).getByLabel(t.workspace.nameLabel).fill(name)
  await dialog(page).getByRole("button", { name: t.workspace.create }).click()
  await toast(page, `Создано пространство «${name}»`)
  await expect.poll(() => current(page).then((w) => w.name)).toBe(name)
}

export async function switchWorkspace(page: Page, name: string) {
  await openApp(page, "/settings")
  if ((await current(page)).name === name) return
  const row = page.getByRole("list", { name: t.workspace.list }).getByRole("listitem").filter({ hasText: name })
  await row.getByRole("button", { name: t.workspace.open }).click()
  await toast(page, `Открыто пространство «${name}»`)
  await expect(page.locator('[data-workspace-status="ready"]')).toBeVisible()
}

/* ------------------------------- entities ---------------------------- */

export async function addTask(page: Page, title: string) {
  await quickAdd(page, t.quick.task)
  await dialog(page).locator("#task-title").fill(title)
  await dialog(page).getByRole("button", { name: t.tasks.add }).click()
  await expect(dialog(page)).toBeHidden()
}

export async function addAccount(page: Page, input: { name: string; currency?: "UZS" | "USD" | "EUR"; balance: number }) {
  await openApp(page, "/finance/accounts")
  await page.getByRole("button", { name: t.accounts.add }).first().click()
  const d = dialog(page)
  await d.locator("#acc-name").fill(input.name)
  if (input.currency && input.currency !== "UZS") await choose(page, d.locator("#acc-currency"), input.currency)
  await d.locator("#acc-balance").fill(String(input.balance))
  await d.getByRole("button", { name: t.accounts.add }).click()
  await expect(d).toBeHidden()
  await toast(page, t.accounts.created)
}

export async function addEntry(
  page: Page,
  input: { type: "expense" | "income"; title: string; amount: number; account: string; category?: string },
) {
  await quickAdd(page, input.type === "expense" ? t.quick.expense : t.quick.income)
  const d = dialog(page)
  await d.locator("#tx-amount").fill(String(input.amount))
  await d.locator("#tx-title").fill(input.title)
  await choose(page, d.locator("#tx-account"), new RegExp(escape(input.account)))
  if (input.category) await choose(page, d.locator("#tx-category"), input.category)
  await d.getByRole("button", { name: input.type === "expense" ? t.finance.addExpense : t.finance.addIncome }).click()
  await expect(d).toBeHidden()
}

export async function addBudget(page: Page, category: ExpenseCategory, limit: number) {
  await openApp(page, "/finance/budgets")
  await page.getByRole("button", { name: t.budgets.addLimit, exact: true }).first().click()
  const d = dialog(page)
  await choose(page, d.locator("#bud-category"), t.finance.category[category])
  await d.locator("#bud-limit").fill(String(limit))
  await d.getByRole("button", { name: t.common.save }).click()
  await expect(d).toBeHidden()
}

export async function openTransfer(page: Page, from: string, to: string, amount: number) {
  await quickAdd(page, t.transfer.action)
  const d = dialog(page)
  await choose(page, d.locator("#tr-from"), new RegExp(escape(from)))
  await choose(page, d.locator("#tr-to"), new RegExp(escape(to)))
  await d.locator("#tr-amount").fill(String(amount))
  return d
}

export const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
/** Digits of a formatted amount (formatting differs between Node and the browser). */
export const digits = (s: string | null | undefined) => (s ?? "").replace(/[^\d-]/g, "").replace(/(?!^)-/g, "")

/** An expense category without a budget in the given data. */
export function freeCategory(data: AppData): ExpenseCategory {
  const cats: ExpenseCategory[] = ["food", "transport", "shopping", "utilities", "health", "entertainment", "education", "other_expense"]
  const free = cats.find((c) => !data.budgets.some((b) => b.category === c))
  if (!free) throw new Error("no free category")
  return free
}
