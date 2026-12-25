# BudgetBoard

A personal budget board for income, bills, spending and savings that works out what's safe to spend. Everything stays in the browser, with no account needed.

Designed and built by [Derrick Nguyen](https://derricknguyen.vercel.app/).

**Live:** https://budgetboard.vercel.app/

![The board with sample data: $640 safe to spend, worked out from income, bills, spending and savings, above six months of cash flow and a calendar of the month](docs/images/board.png)

## The One Number

**Safe to spend = income − bills − everything else spent − savings**

- **Income** is pay received this month, plus regular pay still to come.
- **Bills** are counted once. A payment replaces the planned amount when it shows up.
- **Spent** is every other expense this month.
- **Savings** is the monthly amount for each goal, up to its target.

**Total saved** ends at what the goals hold today. Earlier points take away what each finished month kept.

## What It Does

- **Board:** safe to spend, a calendar of the month, spending and budgets, goals with total saved over time, cash flow, bills, recent transactions and a note.
  - **Edit in place:** income, bills, limits, goals and amounts change where they sit. Enter saves, Escape cancels, and every change can be undone.
  - **Drag to plan:** pull the end of a budget or the savings bar and the totals move live. Arrow keys work on the same handles.
  - **Linked:** point at or tap a category to light up its budget, days, transactions and share.
  - **Exact numbers:** every chart is labelled, and pointing, tapping or focusing on any part gives its amount, share and change.
  - **Make It Yours:** a name, five colours, three starting layouts, and cards that move, widen or hide.

  ![Two cards from the board: spending by category with a draggable limit on each budget, and savings goals with total saved over time](docs/images/spending.png)

- **Transactions:** add, edit, delete, search, and CSV import and export.
- **Budgets:** the month's plan in one bar, monthly limits, regular bills and pay, and savings goals.

  ![The Budgets page: the month's $5,200 plan in one bar, then monthly limits, regular bills and pay, and three savings goals](docs/images/budgets.png)

- **Reports:** how much of each month's income was saved, total saved, spending against last month, tables for the charts, and a PDF report.

  ![The Reports page: income saved each month, total saved, spending against last month and what changed in each category](docs/images/reports.png)

- **Settings:** currency, the day the month starts, accounts, and rules that pick a category.

It opens on six months of sample data that are rebuilt around today's date until something is edited. "Start Your Own" clears it.

## Run It

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Tests for the money maths, edits and undo, layouts, dates, CSV, PDF and saved data |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run build` | Production build in `dist/` |

## Where Things Are

- `src/lib/budget.ts`: safe to spend, budgets, bills, cash flow, savings over time and comparisons
- `src/lib/dates.ts`: budget months and due dates
- `src/lib/sample.ts`: the sample months
- `src/lib/store.ts`: saved data, including data from earlier versions
- `src/lib/edits.ts`: every change made on the board, as plain functions
- `src/lib/board.ts`: layouts, saved and read back safely
- `src/cards/`: one file per card
- `src/pages/`: one file per screen

Built with JavaScript, React and Chart.js, written in TypeScript and styled with Tailwind CSS.
