import { describe, expect, it } from 'vitest';
import { averageSaved, budgetRows, everydayPace, goalThisMonth, matchRecurring, monthlyFlow, safeToSpend, savedOverTime, whereMoneyWent } from '../src/lib/budget';
import { addDays, monthFor } from '../src/lib/dates';
import { percentChange, percentOf } from '../src/lib/money';
import { buildEmpty, buildSample } from '../src/lib/sample';
import type { AppState, Recurring, Transaction } from '../src/types';

const tx = (id: string, date: string, merchant: string, amountCents: number, more: Partial<Transaction> = {}): Transaction => ({
  id, date, merchant, amountCents, type: 'expense', categoryId: 'cat_gro', accountId: 'acc_cc', ...more,
});
const bill = (id: string, name: string, amountCents: number, more: Partial<Recurring> = {}): Recurring => ({
  id, name, amountCents, type: 'expense', categoryId: 'cat_rent', accountId: 'acc_cheq', dueDay: 1, ...more,
});
const blank = (more: Partial<AppState>): AppState => ({ ...buildEmpty(buildSample('2026-05-20')), ...more });

describe('percentages', () => {
  it('are never capped', () => {
    expect(percentOf(20300, 10000)).toBe(203);
    expect(percentOf(18200, 20000)).toBe(91);
    expect(percentOf(500, 0)).toBe(0);
  });
  it('show change against last month, or nothing when there is no last month', () => {
    expect(percentChange(120, 100)).toBe(20);
    expect(percentChange(80, 100)).toBe(-20);
    expect(percentChange(80, 0)).toBeNull();
  });
});

describe('safe to spend', () => {
  it('is income minus bills, minus spent, minus savings', () => {
    const s = safeToSpend(
      blank({
        transactions: [
          tx('a', '2026-05-01', 'Pay', 300000, { type: 'income', categoryId: 'cat_income' }),
          tx('b', '2026-05-03', 'Shop', 20000),
          tx('old', '2026-04-30', 'Shop', 99900),
        ],
        recurring: [bill('r', 'Rent', 100000)],
        goals: [{ id: 'g', name: 'Trip', targetCents: 500000, savedCents: 0, monthlyCents: 30000 }],
      }),
      '2026-05-20',
    );
    expect(s).toMatchObject({ incomeCents: 300000, billsCents: 100000, spentCents: 20000, savingsCents: 30000, safeCents: 150000 });
    expect(s.daysLeft).toBe(12);
    expect(s.perDayCents).toBe(12500);
  });

  it('counts a bill once, before and after it is paid', () => {
    const recurring = [bill('r', 'Rent', 100000)];
    const before = safeToSpend(blank({ recurring }), '2026-05-20');
    const byName = safeToSpend(blank({ recurring, transactions: [tx('p', '2026-05-01', ' rent ', 100000)] }), '2026-05-20');
    const byLink = safeToSpend(blank({ recurring, transactions: [tx('p', '2026-05-01', 'Landlord', 100000, { recurringId: 'r' })] }), '2026-05-20');
    for (const s of [before, byName, byLink]) expect(s).toMatchObject({ billsCents: 100000, spentCents: 0, safeCents: -100000 });
    expect(before.unpaid).toHaveLength(1);
    expect(byName.unpaid).toHaveLength(0);
  });

  it('uses the real amount once a bill is paid', () => {
    const s = safeToSpend(blank({ recurring: [bill('r', 'Power', 7000)], transactions: [tx('p', '2026-05-02', 'Power', 8250)] }), '2026-05-20');
    expect(s.billsCents).toBe(8250);
  });

  it('keeps two paycheques with the same name apart', () => {
    const pay = { type: 'income' as const, categoryId: 'cat_income' };
    const recurring = [bill('p1', 'Paycheque', 210000, pay), bill('p2', 'Paycheque', 210000, { ...pay, dueDay: 15 })];
    const s = blank({ recurring, transactions: [tx('a', '2026-05-01', 'Paycheque', 210000, pay)] });
    expect(safeToSpend(s, '2026-05-10').incomeCents).toBe(420000);
    expect(matchRecurring(s, monthFor('2026-05-10', 1)).rows.map((r) => r.paid)).toEqual([true, false]);
  });

  it('never offers a daily amount when nothing is left', () => {
    expect(safeToSpend(blank({ recurring: [bill('r', 'Rent', 5000)] }), '2026-05-31').perDayCents).toBe(0);
  });

  it('stops setting money aside once a goal is full', () => {
    const goal = { id: 'g', name: 'Trip', targetCents: 10000, monthlyCents: 5000 };
    expect(goalThisMonth({ ...goal, savedCents: 0 })).toBe(5000);
    expect(goalThisMonth({ ...goal, savedCents: 8000 })).toBe(2000);
    expect(goalThisMonth({ ...goal, savedCents: 12000 })).toBe(0);
  });
});

describe('budgets', () => {
  it('label over, close and on track from the real amounts', () => {
    const state = blank({
      categories: [
        { id: 'over', name: 'Over', monthlyBudgetCents: 10000 },
        { id: 'edge', name: 'Edge', monthlyBudgetCents: 10000 },
        { id: 'close', name: 'Close', monthlyBudgetCents: 10000 },
        { id: 'ok', name: 'Ok', monthlyBudgetCents: 10000 },
        { id: 'none', name: 'None' },
      ],
      transactions: [
        tx('1', '2026-05-02', 'x', 20300, { categoryId: 'over' }),
        tx('2', '2026-05-02', 'x', 10000, { categoryId: 'edge' }),
        tx('3', '2026-05-02', 'x', 8500, { categoryId: 'close' }),
        tx('4', '2026-05-02', 'x', 8400, { categoryId: 'ok' }),
      ],
    });
    const rows = budgetRows(state, monthFor('2026-05-20', 1));
    expect(rows.map((r) => [r.percent, r.status])).toEqual([[203, 'over'], [100, 'close'], [85, 'close'], [84, 'ok']]);
    expect(rows[0].leftCents).toBe(-10300);
  });
});

/* The opening screen has to be right whatever day it is opened. */
describe('sample month', () => {
  const days: string[] = [];
  for (let d = '2027-01-01'; d <= '2028-12-31'; d = addDays(d, 1)) days.push(d);

  it('gives the same healthy figures on every date for two years, leap day included', () => {
    for (const day of days) {
      const s = buildSample(day);
      const safe = safeToSpend(s, day);
      const money = [safe.incomeCents, safe.billsCents, safe.spentCents, safe.savingsCents, safe.safeCents];
      expect(money, day).toEqual([520000, 186300, 94700, 175000, 64000]);
      expect(safe.unpaid.map((r) => r.item.name), day).toEqual(['Internet', 'Phone']);
      expect(safe.daysLeft, day).toBeGreaterThanOrEqual(5);

      const pct = Object.fromEntries(budgetRows(s, safe.period).map((r) => [r.categoryId, r.percent]));
      expect(pct, day).toEqual({ cat_gro: 72, cat_trans: 48, cat_eat: 91, cat_shop: 71, cat_fun: 115, cat_health: 64 });
      expect(s.transactions.every((t) => t.date <= day), day).toBe(true);
    }
  });

  it('has rent once in every month', () => {
    for (const day of ['2027-03-01', '2027-03-31', '2028-02-29', '2026-12-23']) {
      const s = buildSample(day);
      const rents = s.transactions.filter((t) => t.merchant === 'Rent');
      expect(rents).toHaveLength(6);
      expect(new Set(rents.map((t) => monthFor(t.date, s.settings.monthStartDay).min)).size).toBe(6);
    }
  });

  it('compares spending with the same days last month', () => {
    for (const day of days) {
      const w = whereMoneyWent(buildSample(day), day);
      expect(w.totalCents, day).toBe(94700);
      expect(w.change, day).toBe(-8);
      expect(w.rows.map((r) => [r.categoryId, r.change]), day).toEqual([
        ['cat_gro', -8], ['cat_eat', -11], ['cat_shop', -20], ['cat_fun', 21], ['cat_trans', -8], ['cat_health', 10],
      ]);
    }
  });

  it('saves about a third of income every month, and no two months are alike', () => {
    for (const day of ['2027-01-31', '2027-03-01', '2028-02-29', '2026-12-23']) {
      const s = buildSample(day);
      const flow = monthlyFlow(s, day, 6);
      expect(flow).toHaveLength(6);
      expect(flow.map((m) => m.current)).toEqual([false, false, false, false, false, true]);
      for (const m of flow) {
        expect(m.billsCents + m.everydayCents + m.savedCents).toBe(m.incomeCents);
        expect(m.rate).toBeGreaterThanOrEqual(28);
      }
      expect(flow.slice(0, 5).map((m) => m.savedCents)).toEqual([158317, 145787, 183542, 179090, 194607]);
      expect(averageSaved(flow)).toEqual({ savedCents: 172269, rate: 34, months: 5 });
      // The merchants differ too, not only the amounts.
      const shops = flow.slice(0, 5).map((m) => s.transactions.filter((t) => !t.recurringId && t.date >= m.period.min && t.date <= m.period.max).map((t) => t.merchant).join());
      expect(new Set(shops).size).toBe(5);
    }
  });

  it('grows the total saved to what the goals hold, then adds this month’s plan', () => {
    for (const day of ['2027-01-31', '2028-02-29', '2026-12-23']) {
      const s = buildSample(day);
      const saved = savedOverTime(s, day)!;
      expect(saved).toMatchObject({ startCents: 1636657, endCents: 2498000, gainCents: 861343, gainPercent: 53 });
      expect(saved.endCents).toBe(s.goals.reduce((n, g) => n + g.savedCents, 0));
      expect(saved.points).toHaveLength(7);
      expect(saved.points[6]).toMatchObject({ planned: true, addedCents: 175000, cents: 2673000 });
      for (let i = 1; i < 7; i++) {
        expect(saved.points[i].cents).toBeGreaterThan(saved.points[i - 1].cents);
        expect(saved.points[i].date > saved.points[i - 1].date).toBe(true);
      }
    }
  });
});

describe('cash flow', () => {
  const pay = { type: 'income' as const, categoryId: 'cat_income' };
  const months = blank({
    recurring: [bill('r', 'Rent', 100000)],
    transactions: [
      tx('a', '2026-03-01', 'Pay', 300000, pay), tx('b', '2026-03-02', 'Rent', 110000), tx('c', '2026-03-09', 'Shop', 40000),
      tx('d', '2026-04-01', 'Pay', 100000, pay), tx('e', '2026-04-02', 'Rent', 100000), tx('f', '2026-04-09', 'Shop', 20000),
      tx('g', '2026-05-01', 'Pay', 300000, pay), tx('h', '2026-05-28', 'Shop', 5000),
    ],
  });
  it('splits each month, skips empty ones at the start, and allows a short month', () => {
    expect(monthlyFlow(months, '2026-05-20', 6).map((m) => [m.billsCents, m.everydayCents, m.savedCents, m.rate])).toEqual([
      [110000, 40000, 150000, 50], [100000, 20000, -20000, -20], [0, 0, 300000, 100],
    ]);
  });
  it('leaves the unfinished month out of the average', () => {
    expect(averageSaved(monthlyFlow(months, '2026-05-20', 6))).toEqual({ savedCents: 65000, rate: 33, months: 2 });
    expect(averageSaved(monthlyFlow(months, '2026-03-20', 6))).toBeNull();
    expect(savedOverTime(months, '2026-03-20')).toBeNull();
    expect(monthlyFlow(blank({}), '2026-05-20', 6)).toEqual([]);
  });
  it('starts at zero when the goals hold less than was kept, and can go down', () => {
    expect(savedOverTime(months, '2026-05-20')!.points.map((p) => p.cents)).toEqual([0, 150000, 130000]);
    expect(savedOverTime(months, '2026-05-20')!.gainPercent).toBeNull();
  });
  it('adds up everyday spending by day without bills', () => {
    expect(everydayPace(months, monthFor('2026-03-01', 1), 10)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 40000, 40000]);
  });
});
