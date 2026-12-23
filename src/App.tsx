import { Moon, Settings as Gear, Sun } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FreshDialog, GoalDialog, ImportDialog, RecurringDialog, TransactionDialog } from './components/dialogs';
import { AppFooter, AppHeader } from './components/shell';
import { AppContext, type AppTools, type Dialog, type Page } from './lib/app-context';
import { todayISO } from './lib/dates';
import { formatMoney } from './lib/money';
import { loadState, saveState } from './lib/store';
import { Budgets } from './pages/Budgets';
import { Overview } from './pages/Overview';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { Transactions } from './pages/Transactions';

const NAV: [Page, string][] = [
  ['overview', 'Overview'],
  ['transactions', 'Transactions'],
  ['budgets', 'Budgets'],
  ['reports', 'Reports'],
];
const PAGES = { overview: Overview, transactions: Transactions, budgets: Budgets, reports: Reports, settings: Settings };
const TITLE = document.title;

function pageFromHash(): Page {
  const name = window.location.hash.replace('#/', '');
  return name in PAGES ? (name as Page) : 'overview';
}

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
  const [state, setState] = useState(() => loadState(today));
  const [page, setPage] = useState<Page>(pageFromHash);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState<{ message: string; undo?: () => void } | null>(null);
  const timer = useRef<number>();
  const [dark, toggleDark] = useDark();

  useEffect(() => {
    saveState(state);
  }, [state]);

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

  const say = useCallback((message: string, undo?: () => void) => {
    window.clearTimeout(timer.current);
    setToast({ message, undo });
    timer.current = window.setTimeout(() => setToast(null), undo ? 7000 : 3000);
  }, []);

  const tools = useMemo<AppTools>(() => {
    const { currency, hideCents } = state.settings;
    return {
      state,
      today,
      dark,
      isSample: state.transactions.some((t) => t.id.startsWith('sample_')),
      edit: (change) => setState((s) => ({ ...change(s), sampleDate: undefined })),
      prefer: (change) => setState((s) => ({ ...s, settings: { ...s.settings, ...change } })),
      replace: setState,
      money: (cents) => formatMoney(cents, currency, hideCents ? false : 'auto'),
      exact: (cents) => formatMoney(cents, currency, !hideCents),
      category: (id) => state.categories.find((c) => c.id === id)?.name ?? 'Other',
      account: (id) => state.accounts.find((a) => a.id === id)?.name ?? 'Other',
      open: setDialog,
      say,
    };
  }, [state, today, dark, say]);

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
        <Current />
      </main>
      <AppFooter note="BudgetBoard by Derrick Nguyen" code="https://github.com/nguyen-derrick/BudgetBoard" />

      {dialog?.kind === 'transaction' && <TransactionDialog id={dialog.id} onClose={close} />}
      {dialog?.kind === 'recurring' && <RecurringDialog id={dialog.id} onClose={close} />}
      {dialog?.kind === 'goal' && <GoalDialog id={dialog.id} onClose={close} />}
      {dialog?.kind === 'import' && <ImportDialog onClose={close} />}
      {dialog?.kind === 'fresh' && <FreshDialog onClose={close} />}
      <div role="status">
        {toast && (
          <div className="toast">
            {toast.message}
            {toast.undo && (
              <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    </AppContext.Provider>
  );
}
