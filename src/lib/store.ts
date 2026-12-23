import type { AppState, Transaction } from '../types';
import { clampStartDay } from './dates';
import { buildSample } from './sample';

// The original key, so data saved by earlier versions still loads.
export const STORAGE_KEY = 'finsight_v2_state';

const OLD_SAMPLE_ID = /^t\d+$/;
const OLD_BUDGETS: Record<string, number | undefined> = {
  cat_gro: 60000,
  cat_rent: 180000,
  cat_eat: 30000,
  cat_trans: 20000,
  cat_subs: 15000,
  cat_health: 15000,
  cat_other: 25000,
};

/** True when saved data is only the first version's sample, with nothing added, removed or changed. */
function isUntouchedOldSample(s: AppState) {
  const ids = new Set(s.transactions.map((t) => t.id));
  return (
    s.transactions.length >= 5 &&
    s.transactions.every((t) => OLD_SAMPLE_ID.test(t.id)) &&
    s.transactions.every((_, i) => ids.has(`t${i + 1}`)) &&
    s.categories.every((c) => c.monthlyBudgetCents === OLD_BUDGETS[c.id]) &&
    s.rules.map((r) => r.id).join() === 'r1,r2,r3' &&
    s.recurring.length === 0 &&
    s.goals.length === 0
  );
}

/** The first version's sample had this month's rent in it twice. Only that copy is removed. */
function dropDoubledRent(txs: Transaction[]) {
  const extra = txs.find((t) => t.id === 't5' && t.merchant === 'Rent');
  const doubled =
    extra && txs.some((t) => t !== extra && OLD_SAMPLE_ID.test(t.id) && t.merchant === 'Rent' && t.date === extra.date);
  return doubled ? txs.filter((t) => t !== extra) : txs;
}

export function readState(raw: string | null, today: string): AppState {
  const fresh = buildSample(today);
  if (!raw) return fresh;
  let saved: Partial<AppState> | null;
  try {
    saved = JSON.parse(raw);
  } catch {
    return fresh;
  }
  if (!saved || saved.version !== 1 || !Array.isArray(saved.transactions)) return fresh;

  const state: AppState = {
    version: 1,
    categories: saved.categories ?? fresh.categories,
    accounts: saved.accounts ?? fresh.accounts,
    rules: saved.rules ?? [],
    transactions: saved.transactions,
    recurring: saved.recurring ?? [],
    goals: saved.goals ?? [],
    settings: {
      currency: saved.settings?.currency === 'USD' ? 'USD' : 'CAD',
      hideCents: Boolean(saved.settings?.hideCents),
      smartCategorize: saved.settings?.smartCategorize ?? true,
      monthStartDay: clampStartDay(saved.settings?.monthStartDay ?? 1),
    },
    ...(saved.sampleDate ? { sampleDate: saved.sampleDate } : {}),
  };

  // Sample data nobody has edited is rebuilt, so it never goes out of date.
  if (state.sampleDate || isUntouchedOldSample(state)) {
    const { currency, hideCents, smartCategorize } = state.settings;
    return { ...fresh, settings: { ...fresh.settings, currency, hideCents, smartCategorize } };
  }
  return { ...state, transactions: dropDoubledRent(state.transactions) };
}

export function loadState(today: string): AppState {
  try {
    return readState(localStorage.getItem(STORAGE_KEY), today);
  } catch {
    return buildSample(today);
  }
}

/** False when the browser refuses to save, for example in some private windows. */
export function saveState(state: AppState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
