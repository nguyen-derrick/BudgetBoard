import type { Currency } from '../types';

/** `cents: 'auto'` drops ".00" on whole dollars and keeps real cents. */
export function formatMoney(value: number, currency: Currency, cents: boolean | 'auto' = true) {
  const show = cents === 'auto' ? value % 100 !== 0 : cents;
  const digits = show ? 2 : 0;
  const text = new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Math.abs(value) / 100);
  const isZero = show ? value === 0 : Math.round(Math.abs(value) / 100) === 0;
  return value < 0 && !isZero ? `−${text}` : text;
}

export function parseMoneyToCents(input: string) {
  const text = input.trim();
  const negative = /^\(.*\)$/.test(text) || /^[^0-9.]*[-−]/.test(text) || /[-−]\s*$/.test(text);
  const cleaned = text.replace(/[^0-9.]/g, '');
  const value = Number(cleaned);
  if (!cleaned || !Number.isFinite(value)) return 0;
  const cents = Math.round(value * 100);
  return negative && cents !== 0 ? -cents : cents;
}

/** True share as a whole percent. Never capped: 203% stays 203%. */
export function percentOf(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/** Percent change, or null when there is nothing to compare with. */
export function percentChange(now: number, before: number) {
  return before > 0 ? Math.round(((now - before) / before) * 100) : null;
}

/** ▲ or ▼ with a percent, for use inside a sentence or a tip. */
export function arrow(value: number | null) {
  if (value === null) return 'New';
  if (value === 0) return 'Same';
  return `${value > 0 ? '▲' : '▼'} ${Math.abs(value)}%`;
}
