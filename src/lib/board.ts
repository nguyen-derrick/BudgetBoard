/* How a visitor has arranged their board. Kept apart from the money, so
   changing the look can never touch a transaction. */

export const BOARD_KEY = 'budgetboard_layout';

export const CARDS = {
  safe: 'Safe to Spend',
  month: 'This Month',
  spending: 'Spending and Budgets',
  goals: 'Savings Goals',
  bills: 'Bills',
  recent: 'Recent Transactions',
  flow: 'Cash Flow',
  note: 'Note',
} as const;

export type CardId = keyof typeof CARDS;
export type Placed = { id: CardId; wide: boolean };

export const ACCENTS = { amber: 'Amber', coral: 'Coral', berry: 'Berry', violet: 'Violet', leaf: 'Leaf' } as const;
export type Accent = keyof typeof ACCENTS;

export type Board = {
  name: string;
  accent: Accent;
  cards: Placed[]; // only the cards on show, in order
  note: string;
  touched: boolean; // true after the first edit, which retires the hint
  version: number;
};

const place = (...ids: string[]): Placed[] =>
  ids.map((id) => ({ id: id.replace('+', '') as CardId, wide: id.endsWith('+') }));

/** A "+" means wide. */
export const LAYOUTS: Record<string, { about: string; cards: Placed[] }> = {
  Planner: { about: 'Everything at a glance', cards: place('safe+', 'flow+', 'month', 'spending+', 'bills', 'goals+') },
  Simple: { about: 'Just the essentials', cards: place('safe+', 'recent', 'spending+') },
  Saver: { about: 'Goals come first', cards: place('safe+', 'goals+', 'note', 'flow+', 'bills', 'spending+') },
};

/* The first default, before Cash Flow joined it. A board still set out like this moves to the new one, once. */
const FIRST_DEFAULT = 'safe:true month:false spending:true goals:false bills:false recent:true';
const VERSION = 2;

export function freshBoard(): Board {
  return { name: '', accent: 'amber', cards: LAYOUTS.Planner.cards.map((c) => ({ ...c })), note: '', touched: false, version: VERSION };
}

const has = (list: object, key: unknown) => Object.keys(list).some((k) => k === key);

/** Reads a saved layout. Anything missing, unknown or broken falls back to the default. */
export function readBoard(raw: string | null): Board {
  const fresh = freshBoard();
  if (!raw) return fresh;
  let saved: Partial<Board> | null;
  try {
    saved = JSON.parse(raw);
  } catch {
    return fresh;
  }
  if (!saved || typeof saved !== 'object') return fresh;

  const seen = new Set<string>();
  const cards = (Array.isArray(saved.cards) ? saved.cards : [])
    .filter((c): c is Placed => Boolean(c) && typeof c === 'object' && has(CARDS, c.id) && !seen.has(c.id) && Boolean(seen.add(c.id)))
    .map((c) => ({ id: c.id, wide: Boolean(c.wide) }));
  const setOut = cards.map((c) => `${c.id}:${c.wide}`).join(' ');
  if (saved.version !== VERSION && setOut === FIRST_DEFAULT) cards.splice(0, cards.length, ...fresh.cards);
  else if (cards.length === 0) cards.push(...fresh.cards);
  // The answer always has a place.
  else if (!seen.has('safe')) cards.unshift({ id: 'safe', wide: true });

  return {
    name: typeof saved.name === 'string' ? saved.name.slice(0, 40) : '',
    accent: typeof saved.accent === 'string' && has(ACCENTS, saved.accent) ? (saved.accent as Accent) : 'amber',
    cards,
    note: typeof saved.note === 'string' ? saved.note.slice(0, 600) : '',
    touched: Boolean(saved.touched),
    version: VERSION,
  };
}

export function moveCard(cards: Placed[], id: CardId, to: number) {
  const from = cards.findIndex((c) => c.id === id);
  if (from < 0) return cards;
  const next = cards.filter((c) => c.id !== id);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, cards[from]);
  return next;
}

/**
 * Column spans out of 6 for a wide screen. A row holds one wide and one narrow
 * card, or three narrow ones. A short row stretches, so there are never gaps.
 */
export function packRows(cards: Placed[]): number[] {
  const spans: number[] = [];
  let row: number[] = [];
  const close = () => {
    const spare = 6 - row.reduce((s, v) => s + v, 0);
    if (row.length && spare) {
      if (row.length === 2 && row[0] === row[1]) row = [3, 3];
      else row[row.length - 1] += spare;
    }
    spans.push(...row);
    row = [];
  };
  for (const card of cards) {
    const span = card.wide ? 4 : 2;
    if (row.reduce((s, v) => s + v, 0) + span > 6) close();
    row.push(span);
  }
  close();
  return spans;
}
