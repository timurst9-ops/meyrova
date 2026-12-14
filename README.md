# MEYROVA

A premium personal-life manager prototype covering tasks, calendar, finance, goals and an assistant. Phase 1–2 is an **interactive demo**: it has no backend, registration, bank integrations or external AI. All data is fictional and lives only in the visitor's browser (`localStorage`).

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npm run build      # production build + type check
```

Requires Node.js 20.9+ (developed on Node 26).

## Demo mode

- Fictional demo data is seeded on the first visit. Each browser has its own isolated copy.
- A visible **Demo mode** banner offers **Reset demo** (with confirmation).
- Banks such as "Lumen Demo Bank" are invented. The app never asks for real card numbers, credentials or passwords.
- No environment variables, API keys or external services are required.

## Finance (Phase 2)

| Route | What it does |
| --- | --- |
| `/finance` | Overview: total balance, month summary, accounts, charts, budgets, recent transactions |
| `/finance/transactions` | Search and filters (type, category, account, date range); edit/delete with undo |
| `/finance/accounts` | Accounts (card, cash, savings, e-wallet; UZS/USD/EUR): create, edit, delete |
| `/finance/budgets` | Monthly budget plus per-category limits, with warnings at 80% and 100% |
| `/finance/analytics` | Week/month/quarter/year: cash flow, cumulative trend, categories, balances |

All calculations live in `src/lib/finance.ts`. Transfers are stored as one record that debits and credits both accounts together. They are excluded from income/expense analytics.

## Deploy to Vercel

The app is a standard Next.js project and needs no environment variables.

1. Push the repository to GitHub (only when you decide to).
2. Open https://vercel.com/new, import `timurst9-ops/meyrova` and keep the detected defaults:
   - Framework: **Next.js**
   - Build command: `npm run build`
   - Output: default
   - Install command: `npm install`
3. Click **Deploy**. Every push to `main` redeploys; pull requests get preview URLs.

To deploy from the CLI instead:

```bash
npm i -g vercel
vercel login
vercel          # preview deployment
vercel --prod   # production deployment
```
