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

// The five months before, latest first, as days after each began. Nothing falls on days 20 to 24,
// so "the same days last month" compares the same list whatever today's date is.
type Month = { payCents: number; powerCents: number; items: Item[] };
const EARLIER: Month[] = [
  {
    payCents: 260000,
    powerCents: 6840,
    items: [
      [2, 'No Frills', 7384, 'cat_gro'],
      [3, 'Presto Top-Up', 4000, 'cat_trans'],
      [4, 'Banh Mi Boys', 2460, 'cat_eat'],
      [6, 'Indigo Books', 3425, 'cat_shop'],
      [7, 'Loblaws', 12136, 'cat_gro'],
      [8, 'Movie Night', 3150, 'cat_fun'],
      [9, 'Pharmacy', 1830, 'cat_health'],
      [10, 'Pho Lunch', 4275, 'cat_eat'],
      [11, 'St. Lawrence Market', 6420, 'cat_gro'],
      [12, 'Uber', 1945, 'cat_trans'],
      [13, 'Winners', 8640, 'cat_shop'],
      [14, 'Neighbourhood Pizza', 3980, 'cat_eat'],
      [15, 'Loblaws', 8975, 'cat_gro'],
      [16, 'Board Game Cafe', 4450, 'cat_fun'],
      [17, 'Canadian Tire', 10035, 'cat_shop'],
      [18, 'Uber', 1855, 'cat_trans'],
      [18, 'Dinner With Friends', 9785, 'cat_eat'],
      [19, 'Yoga Class', 3970, 'cat_health'],
      [19, 'No Frills', 4185, 'cat_gro'],
      [25, 'Loblaws', 10465, 'cat_gro'],
      [25, 'Presto Top-Up', 4000, 'cat_trans'],
      [26, 'Corner Ramen', 3640, 'cat_eat'],
      [26, 'Haircut', 4500, 'cat_health'],
      [26, 'Farmers Market', 3325, 'cat_gro'],
      [27, 'Birthday Gift', 5900, 'cat_other'],
      [27, 'Wine Shop', 3860, 'cat_eat'],
      [27, 'Tim Hortons', 795, 'cat_eat'],
    ],
  },
  {
    payCents: 260000,
    powerCents: 6425,
    items: [
      [2, 'No Frills', 6912, 'cat_gro'],
      [3, 'Presto Top-Up', 4000, 'cat_trans'],
      [4, 'Thai Kitchen', 4390, 'cat_eat'],
      [5, 'Dry Cleaning', 2790, 'cat_other'],
      [6, 'Loblaws', 13247, 'cat_gro'],
      [7, 'Pharmacy', 2375, 'cat_health'],
      [8, 'Tim Hortons', 1120, 'cat_eat'],
      [9, 'Kensington Market', 4485, 'cat_gro'],
      [10, 'Uniqlo', 5990, 'cat_shop'],
      [11, 'GO Train', 3480, 'cat_trans'],
      [12, 'Dinner Party Groceries', 9860, 'cat_gro'],
      [13, 'Dentist', 6000, 'cat_health'],
      [14, 'Weekend Brunch', 5865, 'cat_eat'],
      [15, 'Uber', 2715, 'cat_trans'],
      [16, 'New Boots', 16900, 'cat_shop'],
      [17, 'Concert Tickets', 9400, 'cat_fun'],
      [18, 'IKEA', 8740, 'cat_shop'],
      [19, 'Loblaws', 11630, 'cat_gro'],
      [19, 'Yoga Class', 4150, 'cat_health'],
      [19, 'Charity Donation', 5000, 'cat_other'],
      [25, 'Sushi Night', 7240, 'cat_eat'],
      [25, 'Presto Top-Up', 4000, 'cat_trans'],
      [26, 'No Frills', 5978, 'cat_gro'],
      [26, 'Movie Night', 2850, 'cat_fun'],
      [27, 'Birthday Gift', 6200, 'cat_other'],
    ],
  },
  {
    payCents: 260000,
    powerCents: 7280,
    items: [
      [2, 'Loblaws', 11890, 'cat_gro'],
      [3, 'Presto Top-Up', 4000, 'cat_trans'],
      [4, 'Dinner Out', 8415, 'cat_eat'],
      [5, 'Game Tickets', 7600, 'cat_fun'],
      [6, 'Pharmacy', 1695, 'cat_health'],
      [7, 'No Frills', 7735, 'cat_gro'],
      [8, 'Bike Share', 2100, 'cat_trans'],
      [9, 'Tim Hortons', 965, 'cat_eat'],
      [10, 'Work Clothes', 14250, 'cat_shop'],
      [11, 'Farmers Market', 5140, 'cat_gro'],
      [12, 'Theatre Tickets', 8400, 'cat_fun'],
      [13, 'Eye Exam', 9500, 'cat_health'],
      [14, 'Corner Ramen', 3720, 'cat_eat'],
      [15, 'Yoga Class', 4150, 'cat_health'],
      [16, 'Loblaws', 12465, 'cat_gro'],
      [17, 'Uber', 3360, 'cat_trans'],
      [18, 'Indigo Books', 4180, 'cat_shop'],
      [18, 'Backpack', 8900, 'cat_shop'],
      [19, 'Banh Mi Boys', 2240, 'cat_eat'],
      [19, 'Charity Donation', 5000, 'cat_other'],
      [25, 'Asian Supermarket', 8320, 'cat_gro'],
      [25, 'Birthday Gift', 4500, 'cat_other'],
      [26, 'Presto Top-Up', 4000, 'cat_trans'],
      [26, 'Museum Visit', 2500, 'cat_fun'],
      [27, 'Weekend Brunch', 4985, 'cat_eat'],
    ],
  },
  {
    payCents: 250000,
    powerCents: 9415,
    items: [
      [2, 'Presto Top-Up', 4000, 'cat_trans'],
      [3, 'Loblaws', 10240, 'cat_gro'],
      [4, 'Running Shoes', 8900, 'cat_shop'],
      [5, 'Dessert Stop', 1450, 'cat_eat'],
      [6, 'Movie Night', 2700, 'cat_fun'],
      [7, 'Dry Cleaning', 2450, 'cat_other'],
      [8, 'No Frills', 6685, 'cat_gro'],
      [9, 'Dinner Out', 7680, 'cat_eat'],
      [10, 'Pharmacy', 3120, 'cat_health'],
      [11, 'Home Goods', 4860, 'cat_shop'],
      [12, 'Farmers Market', 6230, 'cat_gro'],
      [13, 'Weekend Getaway', 42000, 'cat_fun'],
      [13, 'Gas', 5860, 'cat_trans'],
      [15, 'Thai Kitchen', 4130, 'cat_eat'],
      [16, 'Yoga Class', 4150, 'cat_health'],
      [17, 'Uniqlo', 7980, 'cat_shop'],
      [18, 'Loblaws', 9875, 'cat_gro'],
      [19, 'Concert Tickets', 6500, 'cat_fun'],
      [19, 'Tim Hortons', 1240, 'cat_eat'],
      [25, 'Uber', 2280, 'cat_trans'],
      [26, 'No Frills', 5410, 'cat_gro'],
      [26, 'Wedding Gift', 15000, 'cat_other'],
      [27, 'Taco Stand', 2890, 'cat_eat'],
    ],
  },
  {
    payCents: 250000,
    powerCents: 8890,
    items: [
      [2, 'No Frills', 7820, 'cat_gro'],
      [3, 'Presto Top-Up', 4000, 'cat_trans'],
      [4, 'Corner Ramen', 3560, 'cat_eat'],
      [5, 'Pharmacy', 2460, 'cat_health'],
      [6, 'Loblaws', 11975, 'cat_gro'],
      [7, 'Canadian Tire', 8650, 'cat_shop'],
      [8, 'Movie Night', 3240, 'cat_fun'],
      [9, 'Weekend Brunch', 6140, 'cat_eat'],
      [10, 'Farmers Market', 5485, 'cat_gro'],
      [10, 'Charity Donation', 5000, 'cat_other'],
      [11, 'Uber', 2640, 'cat_trans'],
      [12, 'Desk Chair', 18900, 'cat_shop'],
      [13, 'Yoga Class', 4150, 'cat_health'],
      [14, 'Neighbourhood Pizza', 4280, 'cat_eat'],
      [15, 'Loblaws', 10890, 'cat_gro'],
      [16, 'Comedy Night', 5600, 'cat_fun'],
      [17, 'Uber', 1980, 'cat_trans'],
      [18, 'Massage', 9500, 'cat_health'],
      [18, 'Tim Hortons', 1085, 'cat_eat'],
      [19, 'Asian Supermarket', 7460, 'cat_gro'],
      [19, 'Indigo Books', 2995, 'cat_shop'],
      [25, 'Sushi Night', 6995, 'cat_eat'],
      [25, 'Birthday Gift', 4800, 'cat_other'],
      [26, 'Presto Top-Up', 4000, 'cat_trans'],
      [26, 'Board Game Cafe', 3900, 'cat_fun'],
      [27, 'No Frills', 6120, 'cat_gro'],
    ],
  },
];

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
    amountCents: 260000,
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
  const spend = (date: string, [, merchant, amountCents, categoryId, note]: Item) =>
    add({
      date,
      merchant,
      amountCents,
      type: 'expense',
      categoryId,
      accountId: 'acc_cc',
      ...(note ? { note } : {}),
    });

  for (const item of THIS_MONTH) spend(addDays(today, -item[0]), item);
  for (let back = 0; back <= EARLIER.length; back++) {
    const earlier: Month | undefined = EARLIER[back - 1];
    const period = back === 0 ? month : monthsBefore(month, back);
    for (const r of recurring) {
      const date = dueDateIn(period, r.dueDay);
      if (date > today) continue;
      const { name: merchant, type, categoryId, accountId, id: recurringId } = r;
      // Pay went up three months ago, and electricity is never the same twice.
      const past = type === 'income' ? earlier?.payCents : recurringId === 'rec_power' ? earlier?.powerCents : undefined;
      const amountCents = past ?? r.amountCents;
      add({ date, merchant, amountCents, type, categoryId, accountId, recurringId });
    }
    for (const item of earlier?.items ?? []) spend(addDays(period.min, item[0]), item);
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
      { id: 'goal_safety', name: 'Emergency Fund', targetCents: 1200000, savedCents: 890000, monthlyCents: 60000, colour: 'Leaf', icon: 'Insurance' },
      { id: 'goal_home', name: 'First Home', targetCents: 4000000, savedCents: 1308000, monthlyCents: 90000, colour: 'Blue', icon: 'Home' },
      { id: 'goal_trip', name: 'Trip to Japan', targetCents: 400000, savedCents: 300000, monthlyCents: 25000, colour: 'Pink', icon: 'Plane' },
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
