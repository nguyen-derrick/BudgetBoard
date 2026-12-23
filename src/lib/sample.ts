import type { AppState, Recurring, Transaction } from '../types';
import { addDays, dayOfMonth, dueDateIn, monthFor, monthsBefore } from './dates';

/* A sample month that reads the same on any date. The budget month is set to
   begin about three weeks ago, so the visitor always lands late in a normal
   month: paid, with most bills settled and two still to come. */

type Item = [days: number, merchant: string, cents: number, category: string, note?: string];

// Everyday spending this month, as days before today.
const THIS_MONTH: Item[] = [
  [1, 'Loblaws', 9462, 'cat_gro', 'Weekly groceries'],
  [2, 'Corner Ramen', 3487, 'cat_eat'],
  [3, 'Indigo Books', 2600, 'cat_shop'],
  [4, 'Uber', 1864, 'cat_trans'],
  [5, 'Tim Hortons', 845, 'cat_eat'],
  [6, 'No Frills', 7135, 'cat_gro'],
  [7, 'Concert Tickets', 6800, 'cat_fun'],
  [8, 'Uniqlo', 8990, 'cat_shop'],
  [9, 'Neighbourhood Pizza', 4620, 'cat_eat'],
  [10, 'Farmers Market', 3840, 'cat_gro'],
  [11, 'Pharmacy', 2250, 'cat_health'],
  [12, 'Uber', 1336, 'cat_trans'],
  [13, 'Loblaws', 8817, 'cat_gro', 'Weekly groceries'],
  [14, 'IKEA', 6110, 'cat_shop'],
  [15, 'Weekend Brunch', 5238, 'cat_eat'],
  [16, 'Movie Night', 2400, 'cat_fun'],
  [17, 'Presto Top-Up', 4000, 'cat_trans'],
  [18, 'Thai Kitchen', 4010, 'cat_eat'],
  [19, 'No Frills', 6746, 'cat_gro'],
  [20, 'Yoga Class', 4150, 'cat_health'],
];

// A typical earlier month, as days after it began.
const EARLIER_MONTH: Item[] = [
  [2, 'No Frills', 8420, 'cat_gro'],
  [3, 'Presto Top-Up', 4000, 'cat_trans'],
  [5, 'Thai Kitchen', 4120, 'cat_eat'],
  [7, 'Loblaws', 12460, 'cat_gro'],
  [8, 'Movie Night', 7600, 'cat_fun'],
  [10, 'Tim Hortons', 2835, 'cat_eat'],
  [11, 'Pharmacy', 5800, 'cat_health'],
  [13, 'Farmers Market', 5230, 'cat_gro'],
  [15, 'Uber', 4570, 'cat_trans'],
  [16, 'Canadian Tire', 27600, 'cat_shop'],
  [17, 'Weekend Brunch', 7845, 'cat_eat'],
  [19, 'Loblaws', 12990, 'cat_gro'],
  [25, 'Corner Ramen', 4460, 'cat_eat'],
  [26, 'No Frills', 7840, 'cat_gro'],
];

// How each earlier month compared with a typical one, latest first.
const EARLIER_SCALE = [1, 1.09, 0.88, 1.16, 0.95];
const ONE_OFFS: Record<number, Item> = {
  2: [21, 'Weekend Getaway', 31000, 'cat_fun'],
  4: [18, 'Winter Boots', 18900, 'cat_shop'],
};

export function buildSample(today: string): AppState {
  const start = addDays(today, -21);
  const monthStartDay = Math.min(28, dayOfMonth(start));
  const month = monthFor(today, monthStartDay);

  const bill = (id: string, name: string, amountCents: number, categoryId: string, date: string): Recurring => ({
    id,
    name,
    amountCents,
    type: 'expense',
    categoryId,
    accountId: id === 'rec_rent' || id === 'rec_power' ? 'acc_cheq' : 'acc_cc',
    dueDay: dayOfMonth(date),
  });
  const pay = (id: string, date: string): Recurring => ({
    id,
    name: 'Paycheque',
    amountCents: 210000,
    type: 'income',
    categoryId: 'cat_income',
    accountId: 'acc_cheq',
    dueDay: dayOfMonth(date),
  });

  const recurring: Recurring[] = [
    pay('rec_pay_1', month.min),
    pay('rec_pay_2', addDays(month.min, 14)),
    bill('rec_rent', 'Rent', 165000, 'cat_rent', month.min),
    bill('rec_netflix', 'Netflix', 1899, 'cat_subs', addDays(month.min, 5)),
    bill('rec_power', 'Electricity', 7132, 'cat_util', addDays(month.min, 9)),
    bill('rec_spotify', 'Spotify', 1269, 'cat_subs', addDays(month.min, 11)),
    bill('rec_net', 'Internet', 6500, 'cat_util', addDays(today, 2)),
    bill('rec_phone', 'Phone', 4500, 'cat_util', addDays(today, 4)),
  ];

  const transactions: Transaction[] = [];
  const add = (t: Omit<Transaction, 'id'>) => transactions.push({ ...t, id: `sample_${transactions.length + 1}` });
  const spend = (date: string, [, merchant, amountCents, categoryId, note]: Item, scale = 1) =>
    add({
      date,
      merchant,
      amountCents: Math.round(amountCents * scale),
      type: 'expense',
      categoryId,
      accountId: 'acc_cc',
      ...(note ? { note } : {}),
    });

  for (const item of THIS_MONTH) spend(addDays(today, -item[0]), item);
  for (let back = 0; back <= EARLIER_SCALE.length; back++) {
    const period = back === 0 ? month : monthsBefore(month, back);
    for (const r of recurring) {
      const date = dueDateIn(period, r.dueDay);
      if (date > today) continue;
      const { name: merchant, amountCents, type, categoryId, accountId, id: recurringId } = r;
      add({ date, merchant, amountCents, type, categoryId, accountId, recurringId });
    }
    if (back === 0) continue;
    const scale = EARLIER_SCALE[back - 1];
    for (const item of EARLIER_MONTH) spend(addDays(period.min, item[0]), item, scale);
    if (ONE_OFFS[back]) spend(addDays(period.min, ONE_OFFS[back][0]), ONE_OFFS[back]);
  }
  transactions.sort((a, b) => b.date.localeCompare(a.date));

  return {
    version: 1,
    sampleDate: today,
    accounts: [
      { id: 'acc_cheq', name: 'Chequing', type: 'chequing' },
      { id: 'acc_cc', name: 'Credit Card', type: 'credit' },
      { id: 'acc_save', name: 'Savings', type: 'savings' },
    ],
    categories: [
      { id: 'cat_gro', name: 'Groceries', monthlyBudgetCents: 50000 },
      { id: 'cat_trans', name: 'Transport', monthlyBudgetCents: 15000 },
      { id: 'cat_eat', name: 'Eating Out', monthlyBudgetCents: 20000 },
      { id: 'cat_shop', name: 'Shopping', monthlyBudgetCents: 25000 },
      { id: 'cat_fun', name: 'Entertainment', monthlyBudgetCents: 8000 },
      { id: 'cat_health', name: 'Health', monthlyBudgetCents: 10000 },
      { id: 'cat_rent', name: 'Rent' },
      { id: 'cat_util', name: 'Utilities' },
      { id: 'cat_subs', name: 'Subscriptions' },
      { id: 'cat_other', name: 'Other' },
      { id: 'cat_income', name: 'Income' },
    ],
    rules: [
      { id: 'r1', contains: 'Uber', categoryId: 'cat_trans' },
      { id: 'r2', contains: 'Loblaws', categoryId: 'cat_gro' },
      { id: 'r3', contains: 'Spotify', categoryId: 'cat_subs' },
    ],
    recurring,
    goals: [
      { id: 'goal_safety', name: 'Emergency Fund', targetCents: 1000000, savedCents: 650000, monthlyCents: 50000 },
      { id: 'goal_trip', name: 'Trip to Japan', targetCents: 300000, savedCents: 225000, monthlyCents: 25000 },
    ],
    transactions,
    settings: { currency: 'CAD', hideCents: false, smartCategorize: true, monthStartDay },
  };
}

/** The same categories and accounts with nothing in them, for entering real numbers. */
export function buildEmpty(sample: AppState): AppState {
  return {
    ...sample,
    sampleDate: undefined,
    transactions: [],
    recurring: [],
    goals: [],
    settings: { ...sample.settings, monthStartDay: 1 },
  };
}
