import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type CSSProperties, type FormEvent } from 'react';
import { CategoryTile, Empty } from '../components/bits';
import { newId, useApp } from '../lib/app-context';
import { budgetRows, goalThisMonth, matchRecurring, spentByCategory, type RecurringRow } from '../lib/budget';
import { friendlyDate, monthFor, periodLabel, shortDate } from '../lib/dates';
import { parseMoneyToCents, percentOf } from '../lib/money';
import type { AppState } from '../types';
import { BudgetTag } from './Overview';

export function Budgets() {
  const { state, today, money, open, edit, say } = useApp();
  const period = monthFor(today, state.settings.monthStartDay);
  const { rows } = matchRecurring(state, period);
  const bills = rows.filter((r) => r.item.type === 'expense');
  const pay = rows.filter((r) => r.item.type === 'income');
  const budgets = budgetRows(state, period);
  const spent = spentByCategory(state.transactions, period);
  const total = budgets.reduce((s, b) => s + b.budgetCents, 0);
  const sum = (list: RecurringRow[]) => list.reduce((s, r) => s + r.amountCents, 0);

  const markPaid = (row: RecurringRow) => {
    const { item } = row;
    const id = newId('tx');
    // Dated on the due day when that has passed, so past months stay correct.
    const date = row.dueDate < today ? row.dueDate : today;
    edit((s) => ({
      ...s,
      transactions: [
        { id, date, merchant: item.name, amountCents: item.amountCents, type: item.type, categoryId: item.categoryId, accountId: item.accountId, recurringId: item.id },
        ...s.transactions,
      ],
    }));
    say(`${item.name} marked as ${item.type === 'income' ? 'received' : 'paid'}`, () =>
      edit((s) => ({ ...s, transactions: s.transactions.filter((t) => t.id !== id) })),
    );
  };

  const regular = (row: RecurringRow) => (
    <li key={row.item.id} className="bill">
      <CategoryTile id={row.item.categoryId} />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{row.item.name}</span>
        <span className="block text-[14px] text-dim">
          {row.paid
            ? `${row.item.type === 'income' ? 'Received' : 'Paid'} ${shortDate(row.paidDate!)}`
            : `${row.dueDate < today ? 'Was due' : 'Due'} ${friendlyDate(row.dueDate, today)}`}
        </span>
      </span>
      <span className="num font-semibold">{money(row.amountCents)}</span>
      <span className="act">
        {row.paid ? (
          <span className="s-pill s-pill-good"><Check size={14} aria-hidden="true" />{row.item.type === 'income' ? 'In' : 'Paid'}</span>
        ) : (
          <button type="button" className="s-btn" style={{ minHeight: 40, paddingInline: 12 }} onClick={() => markPaid(row)}>
            Mark {row.item.type === 'income' ? 'Received' : 'Paid'}
          </button>
        )}
      </span>
      <button type="button" className="icon-btn" aria-label={`Edit ${row.item.name}`} onClick={() => open({ kind: 'recurring', id: row.item.id })}>
        <Pencil />
      </button>
    </li>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Budgets, Bills and Goals</h1>
          <p>The plan behind Safe to Spend for {periodLabel(period).replace(/ (\d)/g, '\u00a0$1')}. Changes save as they are made.</p>
        </div>
      </div>
      <div className="two items-start">
        <section className="s-card" aria-labelledby="limits-title">
          <div className="card-head">
            <div>
              <h2 id="limits-title">Monthly Budgets</h2>
              <p>{money(total)} across {budgets.length} {budgets.length === 1 ? 'category' : 'categories'}</p>
            </div>
          </div>
          <ul className="rows">
            {state.categories
              .filter((c) => c.id !== 'cat_income')
              .map((c) => {
                const row = budgets.find((b) => b.categoryId === c.id);
                return (
                  <li key={c.id} className="budget-edit">
                    <CategoryTile id={c.id} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{c.name}</span>
                      <span className="num flex flex-wrap items-center gap-x-2 text-[14px] text-dim">
                        {money(spent.get(c.id) ?? 0)} spent
                        {row ? <>, {row.percent}% {row.status !== 'ok' && <BudgetTag row={row} />}</> : null}
                      </span>
                    </span>
                    <BudgetInput id={c.id} name={c.name} cents={c.monthlyBudgetCents ?? 0} />
                    {inUse(state, c.id) || c.id === 'cat_other' ? (
                      <span />
                    ) : (
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Remove ${c.name}`}
                        onClick={() => {
                          edit((s) => ({ ...s, categories: s.categories.filter((x) => x.id !== c.id) }));
                          say(`${c.name} removed`, () => edit((s) => ({ ...s, categories: [...s.categories, c] })));
                        }}
                      >
                        <Trash2 />
                      </button>
                    )}
                  </li>
                );
              })}
          </ul>
          <AddCategory />
        </section>

        <div className="grid gap-4">
          <section className="s-card" aria-labelledby="bills-title">
            <div className="card-head">
              <div>
                <h2 id="bills-title">Regular Bills and Pay</h2>
                <p>{money(sum(bills))} in bills, {money(sum(pay))} in pay</p>
              </div>
              <button type="button" className="s-btn" onClick={() => open({ kind: 'recurring' })}>
                <Plus size={17} aria-hidden="true" /> Add
              </button>
            </div>
            {rows.length === 0 ? (
              <Empty title="Nothing Regular Yet">Add pay, rent and subscriptions so they are counted every month.</Empty>
            ) : (
              <ul className="rows">{[...bills, ...pay].map(regular)}</ul>
            )}
          </section>

          <section className="s-card" aria-labelledby="goals-title">
            <div className="card-head">
              <div>
                <h2 id="goals-title">Savings Goals</h2>
                <p>{money(state.goals.reduce((s, g) => s + goalThisMonth(g), 0))} set aside this month</p>
              </div>
              <button type="button" className="s-btn" onClick={() => open({ kind: 'goal' })}>
                <Plus size={17} aria-hidden="true" /> Add
              </button>
            </div>
            {state.goals.length === 0 ? (
              <Empty title="No Goals Yet">Pick something to save for and a monthly amount.</Empty>
            ) : (
              <ul className="rows">
                {state.goals.map((g) => {
                  const percent = percentOf(g.savedCents, g.targetCents);
                  return (
                    <li key={g.id} className="grid grid-cols-[minmax(0,1fr)_auto_42px] items-center gap-x-3 gap-y-2 py-3">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{g.name}</span>
                        <span className="num block text-[14px] text-dim">
                          {money(g.savedCents)} of {money(g.targetCents)}, {money(goalThisMonth(g))} a month
                        </span>
                      </span>
                      <span className="num text-[17px] font-semibold">{percent}%</span>
                      <button type="button" className="icon-btn" aria-label={`Edit ${g.name}`} onClick={() => open({ kind: 'goal', id: g.id })}>
                        <Pencil />
                      </button>
                      <span className="bar col-span-3" aria-hidden="true">
                        <span style={{ width: `${Math.min(100, percent)}%`, '--c': 'var(--b-saved)' } as CSSProperties} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function inUse(s: AppState, id: string) {
  return [s.transactions, s.recurring, s.rules].some((list) => list.some((x) => x.categoryId === id));
}

function BudgetInput({ id, name, cents }: { id: string; name: string; cents: number }) {
  const { edit, say } = useApp();
  const text = cents ? (cents / 100).toFixed(cents % 100 ? 2 : 0) : '';
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      className="input num"
      inputMode="decimal"
      aria-label={`${name} monthly budget`}
      placeholder="No limit"
      value={draft ?? text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      onBlur={() => {
        const next = draft === null ? cents : Math.max(0, parseMoneyToCents(draft));
        setDraft(null);
        if (next === cents) return;
        edit((s) => ({ ...s, categories: s.categories.map((c) => (c.id === id ? { ...c, monthlyBudgetCents: next } : c)) }));
        say(`${name} budget saved`);
      }}
    />
  );
}

function AddCategory() {
  const { state, edit, say } = useApp();
  const [name, setName] = useState('');
  const add = (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    if (state.categories.some((c) => c.name.toLowerCase() === clean.toLowerCase())) return say(`${clean} is already there`);
    edit((s) => ({ ...s, categories: [...s.categories, { id: newId('cat'), name: clean }] }));
    say(`${clean} added`);
    setName('');
  };
  return (
    <form className="mt-3 flex gap-2 border-t border-edge pt-4" onSubmit={add}>
      <input className="input" aria-label="New category name" placeholder="New category" value={name} onChange={(e) => setName(e.target.value)} />
      <button type="submit" className="s-btn whitespace-nowrap">Add Category</button>
    </form>
  );
}
