import { describe, expect, it } from 'vitest';
import { importCSV, parseCSV, toCSV } from '../src/lib/csv';
import { formatMoney, parseMoneyToCents } from '../src/lib/money';
import { buildEmpty, buildSample } from '../src/lib/sample';
import { buildReport } from '../src/lib/report';
import { readState } from '../src/lib/store';
import type { AppState } from '../src/types';

const today = '2026-12-23';
let n = 0;
const id = () => `new_${++n}`;

describe('money', () => {
  it('reads typed amounts', () => {
    expect(parseMoneyToCents('$1,234.56')).toBe(123456);
    expect(parseMoneyToCents('-10')).toBe(-1000);
    expect(parseMoneyToCents('($45.00)')).toBe(-4500);
    expect(parseMoneyToCents('abc')).toBe(0);
  });
  it('writes amounts', () => {
    expect(formatMoney(64000, 'CAD', 'auto')).toBe('$640');
    expect(formatMoney(-1299, 'CAD')).toBe('−$12.99');
    expect(formatMoney(-20, 'USD', false)).toBe('$0');
  });
});

describe('CSV', () => {
  const empty = buildEmpty(buildSample(today));

  it('comes back the same after export and import', () => {
    const state = buildSample(today);
    state.transactions[0].note = 'Two lines,\nand a "quote"';
    const back = importCSV(toCSV(state), empty, id);
    expect(back.skipped).toBe(0);
    const plain = (list: AppState['transactions']) =>
      list.map(({ date, merchant, amountCents, type, categoryId, accountId, note }) => [date, merchant, amountCents, type, categoryId, accountId, note]);
    expect(plain(back.transactions)).toEqual(plain(state.transactions));
  });
  it('handles quoted commas and Windows line ends', () => {
    expect(parseCSV('a,b\r\n"x, y",2\r\n')).toEqual([['a', 'b'], ['x, y', '2']]);
  });
  it('reads "Income" in any case, and signs when there is no type column', () => {
    const typed = importCSV('Date,Merchant,Amount,Type\n2026-01-02,Pay,2000,Income', empty, id);
    expect(typed.transactions[0].type).toBe('income');
    const signed = importCSV('date,merchant,amount\n2026-01-02,Pay,2000\n2026-01-03,Uber,-12.50', empty, id);
    expect(signed.transactions.map((t) => [t.type, t.categoryId, t.amountCents])).toEqual([
      ['income', 'cat_income', 200000],
      ['expense', 'cat_trans', 1250],
    ]);
  });
  it('counts rows it cannot read and explains a bad file', () => {
    expect(importCSV('date,merchant,amount\n2026-02-30,X,5\n2026-02-20,Y,5', empty, id)).toMatchObject({ skipped: 1 });
    expect(importCSV('when,amount\nx,1', empty, id).error).toContain('date, merchant');
  });
});

describe('saved data', () => {
  const oldTx = (i: number, more = {}) => ({
    id: `t${i}`, date: '2026-12-04', merchant: 'Shop', amountCents: 1000, type: 'expense', categoryId: 'cat_other', accountId: 'acc_cc', ...more,
  });
  const old = {
    version: 1,
    accounts: [{ id: 'acc_cc', name: 'Credit Card', type: 'credit' }],
    categories: [{ id: 'cat_rent', name: 'Rent', emoji: '🏠', monthlyBudgetCents: 180000 }, { id: 'cat_income', name: 'Income' }],
    rules: ['r1', 'r2', 'r3'].map((r) => ({ id: r, contains: r, categoryId: 'cat_other' })),
    transactions: [
      oldTx(1), oldTx(2), oldTx(3), oldTx(4),
      oldTx(5, { merchant: 'Rent', date: '2026-12-01', amountCents: 180000 }),
      oldTx(6, { merchant: 'Rent', date: '2026-12-01', amountCents: 185000 }),
    ],
    settings: { currency: 'USD', hideCents: true, smartCategorize: false },
  };

  it('starts with the sample, and survives a broken save', () => {
    expect(readState(null, today).sampleDate).toBe(today);
    expect(readState('{oops', today).sampleDate).toBe(today);
  });
  it('replaces the untouched old sample but keeps preferences', () => {
    const s = readState(JSON.stringify(old), today);
    expect(s.sampleDate).toBe(today);
    expect(s.settings).toMatchObject({ currency: 'USD', hideCents: true, smartCategorize: false });
  });
  it('keeps everything a visitor added, and drops only the doubled rent', () => {
    const mine = { ...oldTx(0), id: 'tx_abc', merchant: 'My Coffee' };
    const s = readState(JSON.stringify({ ...old, transactions: [mine, ...old.transactions] }), today);
    expect(s.transactions.map((t) => t.id)).toEqual(['tx_abc', 't1', 't2', 't3', 't4', 't6']);
    expect(s.categories).toEqual(old.categories);
    expect(s).toMatchObject({ recurring: [], goals: [], settings: { currency: 'USD', monthStartDay: 1 } });
  });
  it('updates an untouched sample from an earlier visit, and keeps one that was edited', () => {
    const was = { ...buildSample('2026-12-01'), goals: [{ id: 'goal_trip', name: 'Trip to Japan', targetCents: 300000, savedCents: 225000, monthlyCents: 25000 }] };
    expect(readState(JSON.stringify(was), today)).toEqual(buildSample(today));
    const mine = { ...was, sampleDate: undefined };
    const s = readState(JSON.stringify(mine), today);
    expect(s.goals).toEqual(was.goals);
    expect(s.transactions).toEqual(was.transactions);
  });
  it('keeps the old sample if a budget was changed', () => {
    const categories = [{ ...old.categories[0], monthlyBudgetCents: 170000 }];
    expect(readState(JSON.stringify({ ...old, categories }), today).sampleDate).toBeUndefined();
  });
  it('moves an unedited sample forward, and leaves an edited one alone', () => {
    const sample = buildSample('2026-10-01');
    expect(readState(JSON.stringify(sample), today).sampleDate).toBe(today);
    const edited = { ...sample, sampleDate: undefined };
    expect(readState(JSON.stringify(edited), today)).toEqual(JSON.parse(JSON.stringify(edited)));
  });
});

describe('PDF report', () => {
  it('holds the same answer as the screen, and every transaction this month', () => {
    const doc = buildReport(buildSample(today), today);
    const text = doc.output();
    expect(text.startsWith('%PDF-')).toBe(true);
    for (const part of ['Monthly Budget Report', 'Sample data', '$640.00', '115%', 'Paid Dec 2', 'Due Dec 25', 'Corner Ramen']) expect(text).toContain(part);
    expect(doc.getNumberOfPages()).toBe(2);
  });
  it('still works with nothing entered', () => {
    expect(buildReport(buildEmpty(buildSample(today)), today).output()).toContain('$0.00');
  });
});
