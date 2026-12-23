import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { newId, useApp } from '../lib/app-context';
import { downloadCSV, downloadPDF } from '../lib/download';
import { buildSample } from '../lib/sample';
import type { Account, Currency } from '../types';

const ACCOUNT_TYPES: Record<Account['type'], string> = { chequing: 'Chequing', credit: 'Credit Card', savings: 'Savings' };

export function Settings() {
  const { state, today, category, edit, prefer, replace, open, say } = useApp();
  const { settings } = state;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Everything is saved in this browser and never sent anywhere.</p>
        </div>
      </div>
      <div className="two items-start">
        <div className="grid gap-4">
          <section className="s-card" aria-labelledby="pref-title">
            <div className="card-head"><h2 id="pref-title">Preferences</h2></div>
            <div className="form-grid">
              <label className="field">
                Currency
                <select className="input" value={settings.currency} onChange={(e) => prefer({ currency: e.target.value as Currency })}>
                  <option value="CAD">Canadian Dollars</option>
                  <option value="USD">US Dollars</option>
                </select>
              </label>
              <label className="field">
                Month Starts On
                <select
                  className="input"
                  value={settings.monthStartDay}
                  onChange={(e) => edit((s) => ({ ...s, settings: { ...s.settings, monthStartDay: Number(e.target.value) } }))}
                >
                  {Array.from({ length: 28 }, (_, i) => (
                    <option key={i} value={i + 1}>Day {i + 1}</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="s-sub mt-2">Budgets run from this day each month. Payday is a good choice.</p>
            <label className="check mt-3">
              <span>Hide Cents<small>Round every amount to whole dollars.</small></span>
              <input type="checkbox" checked={settings.hideCents} onChange={(e) => prefer({ hideCents: e.target.checked })} />
            </label>
          </section>

          <section className="s-card" aria-labelledby="data-title">
            <div className="card-head">
              <div>
                <h2 id="data-title">Your Data</h2>
                <p>Take it out, bring it in, or begin again.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="s-btn" onClick={() => open({ kind: 'import' })}>Import CSV</button>
              <button type="button" className="s-btn" onClick={() => { downloadCSV(state, today); say('CSV file downloaded'); }}>Export CSV</button>
              <button
                type="button"
                className="s-btn"
                onClick={() => downloadPDF(state, today).then(() => say('PDF report downloaded'), () => say('The PDF could not be made. Try again.'))}
              >
                Download PDF
              </button>
              <button
                type="button"
                className="s-btn"
                onClick={() => {
                  const before = state;
                  replace(buildSample(today));
                  say('Sample month loaded', () => replace(before));
                }}
              >
                Load Sample Month
              </button>
              <button type="button" className="s-btn danger" onClick={() => open({ kind: 'fresh' })}>Clear Everything</button>
            </div>
          </section>
        </div>

        <div className="grid gap-4">
          <section className="s-card" aria-labelledby="acc-title">
            <div className="card-head"><h2 id="acc-title">Accounts</h2></div>
            <ul className="rows">
              {state.accounts.map((a) => {
                const used = state.transactions.some((t) => t.accountId === a.id) || state.recurring.some((r) => r.accountId === a.id);
                return (
                  <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto_42px] items-center gap-3 py-2">
                    <input
                      className="input"
                      aria-label={`${ACCOUNT_TYPES[a.type]} account name`}
                      defaultValue={a.name}
                      onBlur={(e) => {
                        const name = e.target.value.trim();
                        if (!name) e.target.value = a.name;
                        else if (name !== a.name) {
                          edit((s) => ({ ...s, accounts: s.accounts.map((x) => (x.id === a.id ? { ...x, name } : x)) }));
                          say(`${name} saved`);
                        }
                      }}
                    />
                    <span className="s-sub">{ACCOUNT_TYPES[a.type]}</span>
                    {used || state.accounts.length === 1 ? (
                      <span />
                    ) : (
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Remove ${a.name}`}
                        onClick={() => {
                          edit((s) => ({ ...s, accounts: s.accounts.filter((x) => x.id !== a.id) }));
                          say(`${a.name} removed`, () => edit((s) => ({ ...s, accounts: [...s.accounts, a] })));
                        }}
                      >
                        <Trash2 />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <AddAccount />
          </section>

          <section className="s-card" aria-labelledby="rules-title">
            <div className="card-head">
              <div>
                <h2 id="rules-title">Sorting Rules</h2>
                <p>Names that match a rule get its category automatically.</p>
              </div>
            </div>
            <label className="check">
              <span>Use Sorting Rules</span>
              <input type="checkbox" checked={settings.smartCategorize} onChange={(e) => prefer({ smartCategorize: e.target.checked })} />
            </label>
            <ul className="rows border-t border-edge">
              {state.rules.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="min-w-0"><b className="font-semibold">{r.contains}</b> <span className="text-dim">goes to {category(r.categoryId)}</span></span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Remove the ${r.contains} rule`}
                    onClick={() => {
                      edit((s) => ({ ...s, rules: s.rules.filter((x) => x.id !== r.id) }));
                      say('Rule removed', () => edit((s) => ({ ...s, rules: [r, ...s.rules] })));
                    }}
                  >
                    <Trash2 />
                  </button>
                </li>
              ))}
            </ul>
            <AddRule />
          </section>
        </div>
      </div>
    </>
  );
}

function AddAccount() {
  const { edit, say } = useApp();
  const [name, setName] = useState('');
  const [type, setType] = useState<Account['type']>('chequing');
  const add = (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    edit((s) => ({ ...s, accounts: [...s.accounts, { id: newId('acc'), name: clean, type }] }));
    say(`${clean} added`);
    setName('');
  };
  return (
    <form className="mt-2 grid grid-cols-2 gap-2 border-t border-edge pt-4 sm:grid-cols-[1fr_1fr_auto]" onSubmit={add}>
      <input className="input" aria-label="New account name" placeholder="New account" value={name} onChange={(e) => setName(e.target.value)} />
      <select className="input" aria-label="New account type" value={type} onChange={(e) => setType(e.target.value as Account['type'])}>
        {Object.entries(ACCOUNT_TYPES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
      <button type="submit" className="s-btn col-span-2 sm:col-span-1">Add</button>
    </form>
  );
}

function AddRule() {
  const { state, edit, say } = useApp();
  const [contains, setContains] = useState('');
  const [categoryId, setCategoryId] = useState('cat_other');
  const add = (e: FormEvent) => {
    e.preventDefault();
    const clean = contains.trim();
    if (!clean) return;
    edit((s) => ({ ...s, rules: [{ id: newId('rule'), contains: clean, categoryId }, ...s.rules] }));
    say('Rule added');
    setContains('');
  };
  return (
    <form className="mt-2 grid grid-cols-2 gap-2 border-t border-edge pt-4 sm:grid-cols-[1fr_1fr_auto]" onSubmit={add}>
      <input className="input" aria-label="Name contains" placeholder="Name contains" value={contains} onChange={(e) => setContains(e.target.value)} />
      <select className="input" aria-label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
        {state.categories.filter((c) => c.id !== 'cat_income').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <button type="submit" className="s-btn col-span-2 sm:col-span-1">Add</button>
    </form>
  );
}
