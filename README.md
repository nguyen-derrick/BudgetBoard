# BudgetBoard

Personal finance dashboard for income, spending, budgets and what's safe to spend. Everything stays in the browser, with no account needed.

Designed and built by [Derrick Nguyen](https://derricknguyen.vercel.app/).

## The One Number

**Safe to spend = income − bills − everything else spent − savings**

- **Income** is pay received this month, plus regular pay still to come.
- **Bills** are counted once. A payment replaces the planned amount when it shows up.
- **Spent** is every other expense this month.
- **Savings** is the monthly amount for each goal, up to its target.

## What It Does

- **Overview:** safe to spend, where the money went, budgets that are over or close, and recent transactions.
- **Transactions:** add, edit, delete, search, and CSV import and export.
- **Budgets:** monthly limits, regular bills and pay, and savings goals.
- **Reports:** cash flow by month, changes since last month, and a PDF report.
- **Settings:** currency, the day the month starts, accounts, and rules that pick a category.

It opens on a sample month that is rebuilt around today's date until something is edited. "Start Your Own" clears it.

## Run It

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Tests for the money maths, dates, CSV, PDF and saved data |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run build` | Production build in `dist/` |

## Where Things Are

- `src/lib/budget.ts`: safe to spend, budgets, bills and comparisons
- `src/lib/dates.ts`: budget months and due dates
- `src/lib/sample.ts`: the sample month
- `src/lib/store.ts`: saved data, including data from earlier versions
- `src/pages/`: one file per screen

Built with JavaScript, React and Chart.js, written in TypeScript and styled with Tailwind CSS.
