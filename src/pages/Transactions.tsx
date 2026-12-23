import { Download, Plus, Upload } from 'lucide-react';
import { useState } from 'react';
import { Empty, TxRow } from '../components/bits';
import { useApp } from '../lib/app-context';
import { totalsFor } from '../lib/budget';
import { addDays, inPeriod, monthFor, monthsBefore, type Period } from '../lib/dates';
import { downloadCSV } from '../lib/download';

const PAGE = 20;

export function Transactions() {
  const { state, today, money, category, open, say } = useApp();
  const [search, setSearch] = useState('');
  const [range, setRange] = useState('month');
  const [account, setAccount] = useState('all');
  const [shown, setShown] = useState(PAGE);

  const month = monthFor(today, state.settings.monthStartDay);
  const periods: Record<string, Period> = {
    month,
    last: monthsBefore(month, 1),
    ninety: { min: addDays(today, -89), max: today },
    all: { min: '0000-01-01', max: '9999-12-31' },
  };
  const words = search.trim().toLowerCase();
  const found = state.transactions
    .filter((t) => inPeriod(t.date, periods[range]))
    .filter((t) => account === 'all' || t.accountId === account)
    .filter((t) => !words || [t.merchant, t.note ?? '', category(t.categoryId)].some((v) => v.toLowerCase().includes(words)))
    .sort((a, b) => b.date.localeCompare(a.date));
  const totals = totalsFor(found, periods.all);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Transactions</h1>
          <p>Every payment in and out. Select one to edit it.</p>
        </div>
        <div className="s-actions">
          <button type="button" className="s-btn s-btn-main" onClick={() => open({ kind: 'transaction' })}>
            <Plus size={18} aria-hidden="true" /> Add Transaction
          </button>
          <button type="button" className="s-btn" onClick={() => open({ kind: 'import' })}>
            <Upload size={17} aria-hidden="true" /> Import
          </button>
          <button
            type="button"
            className="s-btn"
            onClick={() => {
              downloadCSV(state, today);
              say('CSV file downloaded');
            }}
          >
            <Download size={17} aria-hidden="true" /> Export
          </button>
        </div>
      </div>

      <div className="filters">
        <input className="input" type="search" aria-label="Search transactions" placeholder="Search by name, note or category" value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE); }} />
        <select className="input" aria-label="Dates" value={range} onChange={(e) => { setRange(e.target.value); setShown(PAGE); }}>
          <option value="month">This Month</option>
          <option value="last">Last Month</option>
          <option value="ninety">Last 90 Days</option>
          <option value="all">All Dates</option>
        </select>
        <select className="input" aria-label="Account" value={account} onChange={(e) => { setAccount(e.target.value); setShown(PAGE); }}>
          <option value="all">All Accounts</option>
          {state.accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
      </div>

      <section className="s-card" aria-label="Transactions found">
        <div className="num mb-2 flex flex-wrap gap-x-6 gap-y-1 text-dim" aria-live="polite">
          <span><b className="font-semibold text-ink">{found.length}</b> {found.length === 1 ? 'transaction' : 'transactions'}</span>
          <span>Money in <b className="font-semibold text-ink">{money(totals.incomeCents)}</b></span>
          <span>Money out <b className="font-semibold text-ink">{money(totals.expenseCents)}</b></span>
        </div>
        {found.length === 0 ? (
          <Empty title="Nothing Found">Try other dates or a shorter search.</Empty>
        ) : (
          <ul className="rows -mx-2">
            {found.slice(0, shown).map((t) => (
              <li key={t.id}>
                <TxRow t={t} onEdit={() => open({ kind: 'transaction', id: t.id })} />
              </li>
            ))}
          </ul>
        )}
        {found.length > shown && (
          <button type="button" className="s-btn mt-4 w-full" onClick={() => setShown(shown + 40)}>
            Show More ({found.length - shown} Left)
          </button>
        )}
      </section>
    </>
  );
}
