import { Moon, Settings as Gear, Sun } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FreshDialog, GoalDialog, ImportDialog, RecurringDialog, TransactionDialog } from './components/dialogs';
import { FocusProvider } from './components/FocusProvider';
import { AppFooter, AppHeader } from './components/shell';
import { AppContext, type AppTools, type Dialog, type Page } from './lib/app-context';
import { BOARD_KEY, readBoard, type Board } from './lib/board';
import { todayISO } from './lib/dates';
import { undoable } from './lib/history';
import { lookOf } from './lib/look';
import { formatMoney } from './lib/money';
import { loadState, saveState } from './lib/store';
import { Budgets } from './pages/Budgets';
import { Home } from './pages/Home';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { Transactions } from './pages/Transactions';
import type { AppState } from './types';

const NAV: [Page, string][] = [
  ['overview', 'Board'],
  ['transactions', 'Transactions'],
  ['budgets', 'Budgets'],
  ['reports', 'Reports'],
];
const PAGES = { overview: Home, transactions: Transactions, budgets: Budgets, reports: Reports, settings: Settings };
const TITLE = document.title;

function pageFromHash(): Page {
  const name = window.location.hash.replace('#/', '');
  return name in PAGES ? (name as Page) : 'overview';
}

function loadBoard() {
  try {
    return readBoard(localStorage.getItem(BOARD_KEY));
  } catch {
    return readBoard(null);
  }
}

type Saved = { state: AppState; board: Board };

function useDark() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    document.documentElement.style.colorScheme = next ? 'dark' : 'light';
    try {
      localStorage.setItem('budgetboard_theme_choice', next ? 'dark' : 'light');
    } catch {
      // The choice still applies until the page is closed.
    }
    setDark(next);
  };
  return [dark, toggle] as const;
}

export default function App() {
  const [today, setToday] = useState(todayISO);
  const [past] = useState(() => undoable<Saved>({ state: loadState(today), board: loadBoard() }));
  const [saved, setSaved] = useState(past.current);
  const [trial, setTrial] = useState<AppState | null>(null);
  const [before, setBefore] = useState<AppState | null>(null);
  const [page, setPage] = useState<Page>(pageFromHash);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState<{ message: string; undo?: boolean } | null>(null);
  const timer = useRef<number>();
  const calm = useRef<number>();
  const [dark, toggleDark] = useDark();

  const { board } = saved;
  const state = trial ?? saved.state;

  useEffect(() => {
    saveState(saved.state);
  }, [saved.state]);
  useEffect(() => {
    try {
      localStorage.setItem(BOARD_KEY, JSON.stringify(board));
    } catch {
      // The layout still applies until the page is closed.
    }
  }, [board]);
  useLayoutEffect(() => {
    document.documentElement.dataset.accent = board.accent;
  }, [board.accent]);

  useEffect(() => {
    const go = () => {
      setPage(pageFromHash());
      window.scrollTo(0, 0);
    };
    // A tab left open overnight picks up the new day when it is looked at again.
    const refresh = () => setToday(todayISO());
    window.addEventListener('hashchange', go);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('hashchange', go);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  useEffect(() => {
    const label = page === 'settings' ? 'Settings' : NAV.find(([id]) => id === page)?.[1];
    document.title = page === 'overview' ? TITLE : `${label} | BudgetBoard | Derrick Nguyen`;
  }, [page]);

  const say = useCallback((message: string, undo = false) => {
    window.clearTimeout(timer.current);
    setToast({ message, undo });
    timer.current = window.setTimeout(() => setToast(null), undo ? 7000 : 3000);
  }, []);

  const undo = useCallback(() => {
    const was = past.undo();
    if (!was) return;
    // The hint does not come back once something has been tried.
    past.replace({ ...was, board: { ...was.board, touched: true } });
    setSaved(past.current());
    setBefore(null);
    say('Undone');
  }, [past, say]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'z' || !(e.metaKey || e.ctrlKey) || e.shiftKey) return;
      if ((e.target as HTMLElement).closest('input, textarea, select, dialog')) return;
      e.preventDefault();
      undo();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [undo]);

  /* Saves a change as one step that can be undone. */
  const save = useCallback(
    (next: Saved, message?: string, run?: string) => {
      const was = past.current();
      if (next.state === was.state && next.board === was.board) return;
      const joined = past.push(next, run);
      setSaved(next);
      if (next.state !== was.state) {
        setBefore((b) => (joined && b ? b : was.state));
        window.clearTimeout(calm.current);
        calm.current = window.setTimeout(() => setBefore(null), 5000);
      }
      if (message) say(message, true);
    },
    [past, say],
  );

  const tools = useMemo<AppTools>(() => {
    const { currency, hideCents } = state.settings;
    const categories = new Map(state.categories.map((c) => [c.id, c]));
    return {
      state,
      board,
      before: trial ? saved.state : before,
      today,
      dark,
      isSample: state.transactions.some((t) => t.id.startsWith('sample_')),
      edit: (change, message, run) => {
        const now = past.current();
        const next = change(now.state);
        if (next === now.state) return;
        save({ state: { ...next, sampleDate: undefined }, board: { ...now.board, touched: true } }, message, run);
      },
      preview: (change) => setTrial(change ? change(past.current().state) : null),
      arrange: (change, message, run) => {
        const now = past.current();
        save({ ...now, board: change(now.board) }, message, run);
      },
      prefer: (change) => {
        const now = past.current();
        past.replace({ ...now, state: { ...now.state, settings: { ...now.state.settings, ...change } } });
        setSaved(past.current());
      },
      replace: (next, message) => save({ ...past.current(), state: next }, message),
      money: (cents) => formatMoney(cents, currency, hideCents ? false : 'auto'),
      exact: (cents) => formatMoney(cents, currency, !hideCents),
      category: (id) => categories.get(id)?.name ?? 'Other',
      look: (id) => lookOf(id, categories.get(id), dark),
      account: (id) => state.accounts.find((a) => a.id === id)?.name ?? 'Other',
      open: setDialog,
      say,
    };
  }, [state, board, trial, saved.state, before, today, dark, past, save, say]);

  const Current = PAGES[page];
  const close = () => setDialog(null);

  return (
    <AppContext.Provider value={tools}>
      <AppHeader
        name="BudgetBoard"
        home={<a href="#/overview">BudgetBoard</a>}
        icon={
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <path d="M9 3.5a7 7 0 1 0 7.5 7.5H9z" />
            <path d="M12.5 2.6a7 7 0 0 1 4.9 4.9h-4.9z" fill="currentColor" />
          </svg>
        }
        theme={
          <span className="flex gap-2">
            <a className="s-theme" href="#/settings" aria-label="Settings" title="Settings" aria-current={page === 'settings' ? 'page' : undefined}>
              <Gear size={18} aria-hidden="true" />
            </a>
            <button type="button" className="s-theme" onClick={toggleDark} aria-label={dark ? 'Use light theme' : 'Use dark theme'}>
              {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
            </button>
          </span>
        }
      >
        <nav className="s-nav" aria-label="Main">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#/${id}`} aria-current={page === id ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </nav>
      </AppHeader>

      <main className={`s-wrap ${page === 'overview' ? '' : 'pb-12'}`}>
        <FocusProvider key={page}>
          <Current />
        </FocusProvider>
      </main>
      <AppFooter note="BudgetBoard by Derrick Nguyen" code="https://github.com/nguyen-derrick/BudgetBoard" />

      {dialog?.kind === 'transaction' && <TransactionDialog id={dialog.id} date={dialog.date} onClose={close} />}
      {dialog?.kind === 'recurring' && <RecurringDialog id={dialog.id} onClose={close} />}
      {dialog?.kind === 'goal' && <GoalDialog id={dialog.id} onClose={close} />}
      {dialog?.kind === 'import' && <ImportDialog onClose={close} />}
      {dialog?.kind === 'fresh' && <FreshDialog onClose={close} />}
      <div role="status">
        {toast && (
          <div className="toast">
            {toast.message}
            {toast.undo && (
              <button type="button" onClick={undo}>
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    </AppContext.Provider>
  );
}
