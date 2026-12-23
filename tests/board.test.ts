import { describe, expect, it } from 'vitest';
import { budgetRows, daysOf, goalFinish, plannedByBudgets, safeToSpend } from '../src/lib/budget';
import { freshBoard, LAYOUTS, moveCard, packRows, readBoard } from '../src/lib/board';
import { monthFor } from '../src/lib/dates';
import { removeCategory, setIncome, setRecurringAmount, setSavings, splitLike, togglePaid, updateCategory } from '../src/lib/edits';
import { undoable } from '../src/lib/history';
import { buildEmpty, buildSample } from '../src/lib/sample';

const today = '2026-12-23';
const sample = buildSample(today);
const period = monthFor(today, sample.settings.monthStartDay);
const safe = (s: typeof sample) => safeToSpend(s, today);
let n = 0;
const id = () => `n${++n}`;

describe('edits on the board', () => {
  it('income changes both paycheques and nothing else', () => {
    const s = setIncome(sample, 550000, period, today, id);
    expect(safe(s)).toMatchObject({ incomeCents: 550000, billsCents: 186300, spentCents: 94700, safeCents: 94000 });
    expect(s.recurring.filter((r) => r.type === 'income').map((r) => r.amountCents)).toEqual([275000, 275000]);
    expect(s.transactions).toHaveLength(sample.transactions.length);
  });
  it('income leaves one-off income alone, and starts regular pay on an empty board', () => {
    const extra = { ...sample.transactions[0], id: 'x', merchant: 'Refund', type: 'income' as const, categoryId: 'cat_income', amountCents: 10001 };
    const s = setIncome({ ...sample, transactions: [extra, ...sample.transactions] }, 500000, period, today, id);
    expect(safe(s).incomeCents).toBe(500000);
    expect(s.transactions[0].amountCents).toBe(10001);
    expect(safe(setIncome(buildEmpty(sample), 300000, monthFor(today, 1), today, id)).incomeCents).toBe(300000);
  });
  it('a bill changes whether or not it is paid, this month only', () => {
    const paid = setRecurringAmount(sample, 'rec_rent', 170000, period);
    expect(safe(paid).safeCents).toBe(59000);
    expect(paid.transactions.filter((t) => t.merchant === 'Rent' && t.amountCents === 170000)).toHaveLength(1);
    expect(safe(setRecurringAmount(sample, 'rec_net', 7500, period)).safeCents).toBe(63000);
  });
  it('savings are shared like before, and stop when goals are full', () => {
    const more = setSavings(sample, 180000);
    expect(more.goals.map((g) => g.monthlyCents)).toEqual([61715, 92571, 25714]);
    expect(safe(more).safeCents).toBe(59000);
    const all = setSavings(sample, 99999900);
    expect(all.goals.map((g) => g.monthlyCents)).toEqual([310000, 2692000, 100000]);
    const none = setSavings(sample, 0);
    expect(safe(none).savingsCents).toBe(0);
    expect(setSavings(none, 10000).goals.map((g) => g.monthlyCents)).toEqual([3334, 3333, 3333]);
  });
  it('a goal that fills up passes the rest on', () => {
    expect(setSavings(sample, 1000000).goals.map((g) => g.monthlyCents)).toEqual([310000, 590000, 100000]);
  });
  it('splits to the cent', () => {
    expect(splitLike(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(splitLike(7, [0, 0])).toEqual([4, 3]);
  });
  it('marking a bill paid and unpaid never moves what is safe', () => {
    const paid = togglePaid(sample, 'rec_net', period, today, id);
    expect(safe(paid)).toMatchObject({ safeCents: 64000 });
    expect(safe(paid).unpaid).toHaveLength(1);
    expect(togglePaid(paid, 'rec_net', period, today, id).transactions).toEqual(sample.transactions);
  });
  it('deleting a category keeps its spending under Other', () => {
    const s = removeCategory(sample, 'cat_gro');
    expect(s.categories.some((c) => c.id === 'cat_gro')).toBe(false);
    expect(safe(s).spentCents).toBe(94700);
    expect(s.rules.some((r) => r.categoryId === 'cat_gro')).toBe(false);
    expect(removeCategory(sample, 'cat_other')).toBe(sample);
  });
  it('a budget limit moves what is free, not what is safe', () => {
    const before = plannedByBudgets(budgetRows(sample, period), 64000);
    expect(before).toEqual({ plannedCents: 34500, freeCents: 29500 });
    const s = updateCategory(sample, 'cat_gro', { monthlyBudgetCents: 55000 });
    expect(safe(s).safeCents).toBe(64000);
    expect(plannedByBudgets(budgetRows(s, period), 64000).freeCents).toBe(24500);
  });
});

describe('undo', () => {
  it('goes back one edit at a time, and joins one drag or key run into a single step', () => {
    const h = undoable({ v: 0 }, () => clock);
    let clock = 0;
    h.push({ v: 1 });
    clock = 100;
    h.push({ v: 2 }, 'savings');
    clock = 900;
    h.push({ v: 3 }, 'savings');
    clock = 9000;
    h.push({ v: 4 }, 'savings');
    expect(h.current()).toEqual({ v: 4 });
    expect(h.undo()).toEqual({ v: 3 });
    expect(h.undo()).toEqual({ v: 1 });
    expect(h.undo()).toEqual({ v: 0 });
    expect(h.undo()).toBeNull();
  });
});

describe('goal dates', () => {
  const goal = { id: 'g', name: 'Trip', targetCents: 100000, savedCents: 0, monthlyCents: 25000 };
  const month = monthFor('2026-12-23', 1);
  it('count this month as the first one', () => {
    expect(goalFinish(goal, month)).toEqual({ done: false, month: '2027-03-31' });
    expect(goalFinish({ ...goal, savedCents: 80000 }, month)?.month).toBe('2026-12-31');
    expect(goalFinish({ ...goal, monthlyCents: 24999 }, month)?.month).toBe('2027-04-30');
  });
  it('are missing without a monthly amount, and done when full', () => {
    expect(goalFinish({ ...goal, monthlyCents: 0 }, month)).toBeNull();
    expect(goalFinish({ ...goal, savedCents: 100000 }, month)?.done).toBe(true);
  });
});

describe('month view', () => {
  it('adds up to the same figures as the sum', () => {
    const days = daysOf(sample, period);
    const total = (f: (d: (typeof days)[0]) => number) => days.reduce((s, d) => s + f(d), 0);
    expect(days[0].date).toBe('2026-12-02');
    expect(days[days.length - 1].date).toBe('2027-01-01');
    expect(total((d) => d.incomeCents)).toBe(520000);
    expect(total((d) => d.spentCents)).toBe(94700);
    expect(total((d) => d.bills.reduce((s, b) => s + b.amountCents, 0))).toBe(186300);
    expect(days.find((d) => d.date === '2026-12-25')?.bills[0]).toMatchObject({ paid: false, item: { name: 'Internet' } });
  });
});

describe('layout', () => {
  it('comes back as it was saved', () => {
    const board = { ...freshBoard(), name: "Maya's Board", accent: 'berry' as const, note: 'Rent goes up in May', touched: true, cards: moveCard(LAYOUTS.Saver.cards, 'goals', 0) };
    expect(readBoard(JSON.stringify(board))).toEqual(board);
  });
  it('falls back when it is missing or broken', () => {
    for (const raw of [null, '', '{oops', 'null', '5', '[]', '{"cards":"x"}', '{"cards":[null,3,{"id":"nope"},{"id":"toString"}]}']) expect(readBoard(raw), String(raw)).toEqual(freshBoard());
  });
  it('moves the first default to the new one once, and leaves an arranged board alone', () => {
    const first = [['safe', 1], ['month', 0], ['spending', 1], ['goals', 0], ['bills', 0], ['recent', 1]].map(([id, wide]) => ({ id, wide: Boolean(wide) }));
    const saved = { name: 'Maya', accent: 'berry', cards: first, note: 'Hi', touched: true };
    expect(readBoard(JSON.stringify(saved))).toMatchObject({ name: 'Maya', accent: 'berry', note: 'Hi', touched: true, cards: LAYOUTS.Planner.cards });
    expect(readBoard(JSON.stringify({ ...saved, version: 2 })).cards).toEqual(first);
    const moved = [first[0], first[2], first[1]];
    expect(readBoard(JSON.stringify({ ...saved, cards: moved })).cards).toEqual(moved);
  });
  it('drops unknown and repeated cards, and always keeps the answer', () => {
    const b = readBoard(JSON.stringify({ name: 7, accent: 'neon', cards: [{ id: 'bills' }, { id: 'old_card', wide: true }, { id: 'bills', wide: true }] }));
    expect(b.cards).toEqual([{ id: 'safe', wide: true }, { id: 'bills', wide: false }]);
    expect(b).toMatchObject({ name: '', accent: 'amber' });
  });
  it('resets without sharing the default list', () => {
    freshBoard().cards.pop();
    expect(freshBoard().cards).toEqual(LAYOUTS.Planner.cards);
  });
  it('moves cards and stops at the ends', () => {
    const order = (to: number) => moveCard(LAYOUTS.Simple.cards, 'recent', to).map((c) => c.id);
    expect(order(0)).toEqual(['recent', 'safe', 'spending']);
    expect(order(99)).toEqual(['safe', 'spending', 'recent']);
    expect(order(-5)).toEqual(['recent', 'safe', 'spending']);
  });
  it('fills every row', () => {
    const w = { id: 'safe' as const, wide: true };
    const s = { id: 'note' as const, wide: false };
    expect(packRows([w, s])).toEqual([4, 2]);
    expect(packRows([w])).toEqual([6]);
    expect(packRows([s, s, s, w])).toEqual([2, 2, 2, 6]);
    expect(packRows([s, s, w])).toEqual([3, 3, 6]);
    expect(packRows([w, w, s])).toEqual([6, 4, 2]);
    for (const { cards } of Object.values(LAYOUTS)) expect(packRows(cards).reduce((a, b) => a + b, 0) % 6).toBe(0);
  });
});
