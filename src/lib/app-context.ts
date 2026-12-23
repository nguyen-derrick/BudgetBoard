import { createContext, useContext } from 'react';
import type { AppState, Settings } from '../types';
import type { Board } from './board';
import type { Look } from './look';

export type Page = 'overview' | 'transactions' | 'budgets' | 'reports' | 'settings';

export type AppTools = {
  /** What is on screen: the saved data, or a preview while something is being dragged. */
  state: AppState;
  board: Board;
  /** The data just before the latest change, for showing what it did. Clears after a moment. */
  before: AppState | null;
  today: string;
  dark: boolean;
  isSample: boolean;
  /** Change saved data. A message offers Undo. Changes with the same `run` undo together. */
  edit: (change: (s: AppState) => AppState, message?: string, run?: string) => void;
  /** Try a change without saving it. Null puts the saved data back. */
  preview: (change: ((s: AppState) => AppState) | null) => void;
  /** Change how the board looks. */
  arrange: (change: (b: Board) => Board, message?: string, run?: string) => void;
  /** Change a preference that does not alter the sample month. */
  prefer: (change: Partial<Settings>) => void;
  replace: (next: AppState, message: string) => void;
  /** Whole dollars when there are no cents. */
  money: (cents: number) => string;
  /** Always two decimals, unless cents are hidden. */
  exact: (cents: number) => string;
  category: (id: string) => string;
  look: (id: string) => Look;
  account: (id: string) => string;
  open: (dialog: Dialog) => void;
  say: (message: string) => void;
};

export type Dialog =
  | { kind: 'transaction'; id?: string; date?: string }
  | { kind: 'recurring'; id?: string }
  | { kind: 'goal'; id?: string }
  | { kind: 'import' }
  | { kind: 'fresh' };

export const AppContext = createContext<AppTools | null>(null);

export function useApp() {
  const tools = useContext(AppContext);
  if (!tools) throw new Error('useApp needs AppContext');
  return tools;
}

let count = 0;
export function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}${count++}`;
}
