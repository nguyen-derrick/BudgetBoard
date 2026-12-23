/* Changes made straight on the board. Each one takes the saved data and returns
   a new copy, so it can be previewed during a drag and undone afterwards. */

import type { AppState, Category, Goal, Recurring } from '../types';
import { goalThisMonth, matchRecurring, safeToSpend } from './budget';
import type { Period } from './dates';

/** Splits `total` in the same proportions as `parts`, to the cent. */
export function splitLike(total: number, parts: number[]) {
  const sum = parts.reduce((s, p) => s + p, 0);
  const shares = parts.map((p) => Math.floor(sum > 0 ? (total * p) / sum : total / parts.length));
  let spare = total - shares.reduce((s, v) => s + v, 0);
  for (let i = 0; spare > 0; i = (i + 1) % shares.length, spare--) shares[i]++;
  return shares;
}

/** Sets the planned amount and, when it was paid once this month, the payment too. */
export function setRecurringAmount(state: AppState, id: string, amountCents: number, period: Period): AppState {
  const payments = matchRecurring(state, period).rows.find((r) => r.item.id === id)?.paymentIds ?? [];
  return {
    ...updateRecurring(state, id, { amountCents }),
    transactions:
      payments.length === 1
        ? state.transactions.map((t) => (t.id === payments[0] ? { ...t, amountCents } : t))
        : state.transactions,
  };
}

/** Changes this month's income by adjusting regular pay. Other income is left alone. */
export function setIncome(state: AppState, totalCents: number, period: Period, today: string, newId: () => string): AppState {
  const pay = matchRecurring(state, period).rows.filter((r) => r.item.type === 'income');
  const payNow = pay.reduce((s, r) => s + r.amountCents, 0);
  const other = safeToSpend(state, today).incomeCents - payNow;
  const wanted = Math.max(0, totalCents - other);
  if (pay.length === 0) {
    if (!wanted) return state;
    const item: Recurring = {
      id: newId(),
      name: 'Pay',
      amountCents: wanted,
      type: 'income',
      categoryId: 'cat_income',
      accountId: state.accounts[0]?.id ?? '',
      dueDay: Number(period.min.slice(8, 10)),
    };
    return { ...state, recurring: [...state.recurring, item] };
  }
  const shares = splitLike(wanted, pay.map((r) => r.amountCents));
  return pay.reduce((s, r, i) => setRecurringAmount(s, r.item.id, shares[i], period), state);
}

/** The most that can be set aside before every goal is full. */
export function savingsLimit(state: AppState) {
  return state.goals.reduce((s, g) => s + Math.max(0, g.targetCents - g.savedCents), 0);
}

/** Changes the total set aside each month, shared between goals as it was before. */
export function setSavings(state: AppState, totalCents: number): AppState {
  const room = state.goals.map((g) => Math.max(0, g.targetCents - g.savedCents));
  let left = Math.max(0, Math.min(totalCents, savingsLimit(state)));
  const amounts: number[] = state.goals.map(() => 0);
  const weights: number[] = state.goals.map(goalThisMonth);
  // A goal that fills up passes the rest on to the others.
  for (let pass = 0; left > 0 && pass <= state.goals.length; pass++) {
    const open = amounts.map((_, i) => i).filter((i) => amounts[i] < room[i]);
    if (!open.length) break;
    const shares = splitLike(left, open.map((i) => weights[i]));
    open.forEach((goal, n) => {
      const add = Math.min(shares[n], room[goal] - amounts[goal]);
      amounts[goal] += add;
      left -= add;
      // If only goals that had nothing are still open, share evenly between them.
      if (amounts[goal] >= room[goal]) weights[goal] = 0;
    });
    if (left > 0 && !weights.some(Boolean)) weights.fill(1);
  }
  return { ...state, goals: state.goals.map((g, i) => ({ ...g, monthlyCents: amounts[i] })) };
}

export function updateGoal(state: AppState, id: string, change: Partial<Goal>): AppState {
  return { ...state, goals: state.goals.map((g) => (g.id === id ? { ...g, ...change } : g)) };
}

export function updateCategory(state: AppState, id: string, change: Partial<Category>): AppState {
  return { ...state, categories: state.categories.map((c) => (c.id === id ? { ...c, ...change } : c)) };
}

export function updateRecurring(state: AppState, id: string, change: Partial<Recurring>): AppState {
  return { ...state, recurring: state.recurring.map((r) => (r.id === id ? { ...r, ...change } : r)) };
}

/** Everything in a deleted category moves to Other, so no spending is lost. */
export function removeCategory(state: AppState, id: string): AppState {
  if (id === 'cat_other' || id === 'cat_income') return state;
  const move = <T extends { categoryId: string }>(list: T[]) =>
    list.map((x) => (x.categoryId === id ? { ...x, categoryId: 'cat_other' } : x));
  const categories = state.categories.filter((c) => c.id !== id);
  if (!categories.some((c) => c.id === 'cat_other')) categories.push({ id: 'cat_other', name: 'Other' });
  return {
    ...state,
    categories,
    transactions: move(state.transactions),
    recurring: move(state.recurring),
    rules: state.rules.filter((r) => r.categoryId !== id),
  };
}

/** Adds this month's payment for a bill or paycheque, or takes it away again. */
export function togglePaid(state: AppState, id: string, period: Period, today: string, newId: () => string): AppState {
  const row = matchRecurring(state, period).rows.find((r) => r.item.id === id);
  if (!row) return state;
  if (row.paid) {
    const gone = new Set(row.paymentIds);
    return { ...state, transactions: state.transactions.filter((t) => !gone.has(t.id)) };
  }
  const { item, dueDate } = row;
  return {
    ...state,
    transactions: [
      {
        id: newId(),
        date: dueDate < today ? dueDate : today,
        merchant: item.name,
        amountCents: item.amountCents,
        type: item.type,
        categoryId: item.categoryId,
        accountId: item.accountId,
        recurringId: item.id,
      },
      ...state.transactions,
    ],
  };
}
