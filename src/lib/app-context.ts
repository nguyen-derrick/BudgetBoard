import { createContext, useContext } from 'react';
import type { AppState, Settings } from '../types';

export type Page = 'overview' | 'transactions' | 'budgets' | 'reports' | 'settings';

export type AppTools = {
  state: AppState;
  today: string;
  dark: boolean;
  isSample: boolean;
  /** Change saved data. */
  edit: (change: (s: AppState) => AppState) => void;
  /** Change a preference that does not alter the sample month. */
  prefer: (change: Partial<Settings>) => void;
  replace: (next: AppState) => void;
  /** Whole dollars when there are no cents. */
  money: (cents: number) => string;
  /** Always two decimals, unless cents are hidden. */
  exact: (cents: number) => string;
  category: (id: string) => string;
  account: (id: string) => string;
  open: (dialog: Dialog) => void;
  say: (message: string, undo?: () => void) => void;
};

export type Dialog =
  | { kind: 'transaction'; id?: string }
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
