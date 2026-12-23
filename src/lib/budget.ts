import type { AppState, Goal, Recurring, Transaction } from '../types';
import { daysBetween, dueDateIn, inPeriod, monthFor, monthsBefore, sameDaysLastMonth, type Period } from './dates';
import { percentChange, percentOf } from './money';

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export type RecurringRow = {
  item: Recurring;
  dueDate: string;
  paid: boolean;
  paidDate?: string;
  /** The real amount once paid, the planned amount until then. */
  amountCents: number;
};

/**
 * Pairs this month's transactions with the regular items they pay, so each bill
 * is counted once: as a payment when there is one, otherwise as the planned amount.
 */
export function matchRecurring(state: Pick<AppState, 'recurring' | 'transactions'>, period: Period) {
  const paidBy = new Map<string, Transaction[]>();
  const matched = new Set<string>();
  const take = (item: Recurring, t: Transaction) => {
    paidBy.set(item.id, [...(paidBy.get(item.id) ?? []), t]);
    matched.add(t.id);
  };
  const txs = state.transactions
    .filter((t) => inPeriod(t.date, period))
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const t of txs) {
    const item = t.recurringId && state.recurring.find((r) => r.id === t.recurringId && r.type === t.type);
    if (item) take(item, t);
  }
  for (const t of txs) {
    if (matched.has(t.id)) continue;
    const options = state.recurring.filter((r) => r.type === t.type && same(r.name, t.merchant));
    const item = options.find((r) => !paidBy.has(r.id)) ?? options[0];
    if (item) take(item, t);
  }

  const rows: RecurringRow[] = state.recurring
    .map((item) => {
      const payments = paidBy.get(item.id);
      return {
        item,
        dueDate: dueDateIn(period, item.dueDay),
        paid: Boolean(payments),
        paidDate: payments?.[payments.length - 1].date,
        amountCents: payments ? payments.reduce((s, t) => s + t.amountCents, 0) : item.amountCents,
      };
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return { rows, matched };
}

/** What a goal takes this month. A goal that is nearly full only takes what is left. */
export function goalThisMonth(goal: Goal) {
  return Math.max(0, Math.min(goal.monthlyCents, goal.targetCents - goal.savedCents));
}

export type SafeToSpend = {
  period: Period;
  incomeCents: number;
  billsCents: number;
  spentCents: number;
  savingsCents: number;
  safeCents: number;
  daysLeft: number; // counts today
  perDayCents: number;
  unpaid: RecurringRow[];
};

/** Income, minus bills, minus everything else spent, minus savings, for the current month. */
export function safeToSpend(state: AppState, today: string): SafeToSpend {
  const period = monthFor(today, state.settings.monthStartDay);
  const { rows, matched } = matchRecurring(state, period);
  let incomeCents = 0;
  let billsCents = 0;
  let spentCents = 0;

  for (const row of rows) {
    if (row.item.type === 'income') incomeCents += row.amountCents;
    else billsCents += row.amountCents;
  }
  for (const t of state.transactions) {
    if (!inPeriod(t.date, period) || matched.has(t.id)) continue;
    if (t.type === 'income') incomeCents += t.amountCents;
    else spentCents += t.amountCents;
  }
  const savingsCents = state.goals.reduce((s, g) => s + goalThisMonth(g), 0);
  const safeCents = incomeCents - billsCents - spentCents - savingsCents;
  const daysLeft = daysBetween(today, period.max) + 1;

  return {
    period,
    incomeCents,
    billsCents,
    spentCents,
    savingsCents,
    safeCents,
    daysLeft,
    perDayCents: Math.floor(Math.max(0, safeCents) / daysLeft / 100) * 100,
    unpaid: rows.filter((r) => !r.paid && r.item.type === 'expense'),
  };
}

export function spentByCategory(txs: Transaction[], period: Period) {
  const map = new Map<string, number>();
  for (const t of txs) {
    if (t.type !== 'expense' || !inPeriod(t.date, period)) continue;
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amountCents);
  }
  return map;
}

export type CategorySpend = { categoryId: string; spentCents: number; share: number; change: number | null };

/** Everyday spending this month (bills left out), biggest first, with the change from the same days last month. */
export function whereMoneyWent(state: AppState, today: string) {
  const period = monthFor(today, state.settings.monthStartDay);
  const everyday = (p: Period) => {
    const { matched } = matchRecurring(state, p);
    return state.transactions.filter((t) => !matched.has(t.id));
  };
  const now = spentByCategory(everyday(period), period);
  const last = spentByCategory(everyday(monthsBefore(period, 1)), sameDaysLastMonth(period, today));
  const sum = (m: Map<string, number>) => [...m.values()].reduce((s, v) => s + v, 0);
  const totalCents = sum(now);
  const rows: CategorySpend[] = [...now]
    .map(([categoryId, spentCents]) => ({
      categoryId,
      spentCents,
      share: percentOf(spentCents, totalCents),
      change: percentChange(spentCents, last.get(categoryId) ?? 0),
    }))
    .sort((a, b) => b.spentCents - a.spentCents);
  return { rows, totalCents, change: percentChange(totalCents, sum(last)) };
}

export type BudgetStatus = 'over' | 'close' | 'ok';
export type BudgetRow = {
  categoryId: string;
  budgetCents: number;
  spentCents: number;
  leftCents: number;
  percent: number; // true value, can pass 100
  status: BudgetStatus;
};

/** "Close" starts at 85% of the budget. */
export const CLOSE_AT = 0.85;

export function budgetRows(state: AppState, period: Period): BudgetRow[] {
  const spent = spentByCategory(state.transactions, period);
  return state.categories
    .filter((c) => (c.monthlyBudgetCents ?? 0) > 0)
    .map((c) => {
      const budgetCents = c.monthlyBudgetCents ?? 0;
      const spentCents = spent.get(c.id) ?? 0;
      const status: BudgetStatus =
        spentCents > budgetCents ? 'over' : spentCents >= budgetCents * CLOSE_AT ? 'close' : 'ok';
      return {
        categoryId: c.id,
        budgetCents,
        spentCents,
        leftCents: budgetCents - spentCents,
        percent: percentOf(spentCents, budgetCents),
        status,
      };
    });
}

export function totalsFor(txs: Transaction[], period: Period) {
  let incomeCents = 0;
  let expenseCents = 0;
  for (const t of txs) {
    if (!inPeriod(t.date, period)) continue;
    if (t.type === 'income') incomeCents += t.amountCents;
    else expenseCents += t.amountCents;
  }
  return { incomeCents, expenseCents, netCents: incomeCents - expenseCents };
}

/** Money in and out for the last `count` budget months, oldest first. The current month stops at today. */
export function monthlyTotals(state: AppState, today: string, count: number) {
  const current = monthFor(today, state.settings.monthStartDay);
  return Array.from({ length: count }, (_, i) => {
    const back = count - 1 - i;
    const period = back === 0 ? current : monthsBefore(current, back);
    const counted = back === 0 ? { min: period.min, max: today } : period;
    return { period, current: back === 0, ...totalsFor(state.transactions, counted) };
  });
}

/** Money in minus money out, day by day, for `days` days from the start of `period`. */
export function runningBalance(txs: Transaction[], period: Period, days: number) {
  const byDay = new Array<number>(days).fill(0);
  for (const t of txs) {
    const i = daysBetween(period.min, t.date);
    if (i < 0 || i >= days) continue;
    byDay[i] += t.type === 'income' ? t.amountCents : -t.amountCents;
  }
  let total = 0;
  return byDay.map((v) => (total += v));
}
