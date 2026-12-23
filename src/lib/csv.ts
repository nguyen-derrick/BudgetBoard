import type { AppState, Rule, Transaction, TxType } from '../types';
import { isRealDate } from './dates';
import { parseMoneyToCents } from './money';

export const CSV_HEADERS = ['date', 'merchant', 'amount', 'type', 'category', 'account', 'note'];

function escape(value: string) {
  return /[\n\r,"]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function toCSV(state: AppState) {
  const cat = new Map(state.categories.map((c) => [c.id, c.name]));
  const acc = new Map(state.accounts.map((a) => [a.id, a.name]));
  const rows = [...state.transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((t) => [
      t.date,
      t.merchant,
      (t.amountCents / 100).toFixed(2),
      t.type,
      cat.get(t.categoryId) ?? '',
      acc.get(t.accountId) ?? '',
      t.note ?? '',
    ]);
  return [CSV_HEADERS, ...rows].map((r) => r.map(escape).join(',')).join('\n');
}

export function parseCSV(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell);
  rows.push(row);
  return rows.map((r) => r.map((c) => c.replace(/^\uFEFF/, '').trim())).filter((r) => r.some(Boolean));
}

export function matchRule(merchant: string, rules: Rule[], fallback: string) {
  const name = merchant.toLowerCase();
  return rules.find((r) => r.contains.trim() && name.includes(r.contains.trim().toLowerCase()))?.categoryId ?? fallback;
}

export type ImportResult = { transactions: Transaction[]; skipped: number; error?: string };

export function importCSV(text: string, state: AppState, newId: () => string): ImportResult {
  const [head, ...rows] = parseCSV(text);
  const fail = (error: string): ImportResult => ({ transactions: [], skipped: 0, error });
  if (!head || rows.length === 0) return fail('Add a header row and at least one transaction.');

  const header = head.map((h) => h.toLowerCase());
  const missing = ['date', 'merchant', 'amount'].filter((name) => !header.includes(name));
  if (missing.length) return fail(`The first row needs these columns: ${missing.join(', ')}.`);

  const cell = (row: string[], name: string) => row[header.indexOf(name)] ?? '';
  const catByName = new Map(state.categories.map((c) => [c.name.toLowerCase(), c.id]));
  const accByName = new Map(state.accounts.map((a) => [a.name.toLowerCase(), a.id]));
  const fallbackAccount = state.accounts.find((a) => a.id === 'acc_cc')?.id ?? state.accounts[0]?.id ?? '';
  // Bank files often have no type column and mark spending with a minus sign.
  const signed = rows.some((r) => parseMoneyToCents(cell(r, 'amount')) < 0);

  const transactions: Transaction[] = [];
  let skipped = 0;
  for (const row of rows) {
    const date = cell(row, 'date').slice(0, 10).replace(/\//g, '-');
    const merchant = cell(row, 'merchant');
    const cents = parseMoneyToCents(cell(row, 'amount'));
    if (!isRealDate(date) || !merchant || cents === 0) {
      skipped++;
      continue;
    }
    const written = cell(row, 'type').toLowerCase();
    const type: TxType =
      written === 'income' || written === 'expense' ? written : signed && cents > 0 ? 'income' : 'expense';
    const category = cell(row, 'category').toLowerCase();
    const guess = state.settings.smartCategorize ? matchRule(merchant, state.rules, 'cat_other') : 'cat_other';
    transactions.push({
      id: newId(),
      date,
      merchant,
      amountCents: Math.abs(cents),
      type,
      categoryId: type === 'income' ? 'cat_income' : category ? (catByName.get(category) ?? 'cat_other') : guess,
      accountId: accByName.get(cell(row, 'account').toLowerCase()) ?? fallbackAccount,
      note: cell(row, 'note') || undefined,
    });
  }
  if (!transactions.length) return fail('No rows could be read. Dates need to look like 2026-01-31.');
  return { transactions, skipped };
}
