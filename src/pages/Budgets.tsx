import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type CSSProperties, type FormEvent } from 'react';
import { BudgetTag, CategoryTile, Empty, Panel } from '../components/bits';
import { TipCard } from '../components/TipCard';
import { CategoryTip, GoalTip } from '../components/tips';
import { newId, useApp } from '../lib/app-context';
import { budgetRows, goalThisMonth, matchRecurring, plannedByBudgets, safeToSpend, spentByCategory, type RecurringRow } from '../lib/budget';
import { friendlyDate, monthFor, periodLabel, shortDate } from '../lib/dates';
import { togglePaid } from '../lib/edits';
import { useLinks } from '../lib/focus';
import { goalLook } from '../lib/look';
import { parseMoneyToCents, percentOf } from '../lib/money';
import type { AppState } from '../types';

export function Budgets() {
  const { state, today, money, open, edit, look, dark } = useApp();
  const period = monthFor(today, state.settings.monthStartDay);
  const { link, active } = useLinks();
  const safe = safeToSpend(state, today);
  const { rows } = matchRecurring(state, period);
  const bills = rows.filter((r) => r.item.type === 'expense');
  const pay = rows.filter((r) => r.item.type === 'income');
  const budgets = budgetRows(state, period);
  const spent = spentByCategory(state.transactions, period);
  const total = budgets.reduce((s, b) => s + b.budgetCents, 0);
  const sum = (list: RecurringRow[]) => list.reduce((s, r) => s + r.amountCents, 0);

  const markPaid = ({ item }: RecurringRow) =>
    edit((s) => togglePaid(s, item.id, period, today, () => newId('tx')), `${item.name} marked as ${item.type === 'income' ? 'received' : 'paid'}`);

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
      <Plan incomeCents={safe.incomeCents} billsCents={safe.billsCents} budgetsCents={total} savingsCents={safe.savingsCents} />
      <div className="two items-start">
        <Panel id="limits-title" tone="card-month" title="Monthly Budgets" sub={`${money(total)} across ${budgets.length} ${budgets.length === 1 ? 'category' : 'categories'}, ${money(plannedByBudgets(budgets, 0).plannedCents)} still to use`}>
          <ul className="rows">
            {state.categories
              .filter((c) => c.id !== 'cat_income')
              .map((c) => {
                const row = budgets.find((b) => b.categoryId === c.id);
                return (
                  <li key={c.id} className="budget-edit" {...link([`cat:${c.id}`], <CategoryTip id={c.id} />)}>
                    <CategoryTile id={c.id} />
                    <span className="min-w-0">
                      <button type="button" data-pin aria-pressed={active === `cat:${c.id}`} className="pin-name">{c.name}</button>
                      <span className="num flex flex-wrap items-center gap-x-2 text-[14px] text-dim">
                        {money(spent.get(c.id) ?? 0)} spent
                        {row ? <>, {row.percent}% {row.status !== 'ok' && <BudgetTag row={row} />}</> : null}
                      </span>
                      {row && (
                        <span className="bar" aria-hidden="true" style={{ '--c': look(c.id).colour } as CSSProperties}>
                          <span style={{ width: `${Math.min(100, row.percent)}%` }}>{row.leftCents < 0 && <i style={{ width: `${(-row.leftCents / row.spentCents) * 100}%` }} />}</span>
                        </span>
                      )}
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
                          edit((s) => ({ ...s, categories: s.categories.filter((x) => x.id !== c.id) }), `${c.name} removed`);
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
        </Panel>

        <div className="grid gap-4">
          <Panel
            id="bills-title"
            tone="card-bills"
            title="Regular Bills and Pay"
            sub={`${money(sum(bills))} in bills, ${money(sum(pay))} in pay`}
            extra={<button type="button" className="add" aria-label="Add Bill or Pay" onClick={() => open({ kind: 'recurring' })}><Plus size={16} aria-hidden="true" /> Add</button>}
          >
            {rows.length === 0 ? (
              <Empty title="Nothing Regular Yet">Add pay, rent and subscriptions so they are counted every month.</Empty>
            ) : (
              <ul className="rows">{[...bills, ...pay].map(regular)}</ul>
            )}
          </Panel>

          <Panel
            id="goals-title"
            tone="card-goals"
            title="Savings Goals"
            sub={`${money(safe.savingsCents)} set aside this month`}
            extra={<button type="button" className="add" aria-label="Add Goal" onClick={() => open({ kind: 'goal' })}><Plus size={16} aria-hidden="true" /> Add</button>}
          >
            {state.goals.length === 0 ? (
              <Empty title="No Goals Yet">Pick something to save for and a monthly amount.</Empty>
            ) : (
              <ul className="rows">
                {state.goals.map((g) => {
                  const percent = percentOf(g.savedCents, g.targetCents);
                  const { colour, icon: Icon } = goalLook(g, dark);
                  return (
                    <li key={g.id} className="goal-edit" {...link([`goal:${g.id}`], <GoalTip goal={g} />)} style={{ '--c': colour } as CSSProperties}>
                      <span className="tile" aria-hidden="true"><Icon /></span>
                      <span className="min-w-0">
                        <button type="button" data-pin aria-pressed={active === `goal:${g.id}`} className="pin-name">{g.name}</button>
                        <span className="num block text-[14px] text-dim">
                          {money(g.savedCents)} of {money(g.targetCents)}, {money(goalThisMonth(g))} a month
                        </span>
                      </span>
                      <span className="num text-[17px] font-semibold">{percent}%</span>
                      <button type="button" className="icon-btn" aria-label={`Edit ${g.name}`} onClick={() => open({ kind: 'goal', id: g.id })}>
                        <Pencil />
                      </button>
                      <span className="bar" aria-hidden="true">
                        <span style={{ width: `${Math.min(100, percent)}%` }} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

function inUse(s: AppState, id: string) {
  return [s.transactions, s.recurring, s.rules].some((list) => list.some((x) => x.categoryId === id));
}

function BudgetInput({ id, name, cents }: { id: string; name: string; cents: number }) {
  const { edit } = useApp();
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
        edit((s) => ({ ...s, categories: s.categories.map((c) => (c.id === id ? { ...c, monthlyBudgetCents: next } : c)) }), `${name} budget saved`);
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
    edit((s) => ({ ...s, categories: [...s.categories, { id: newId('cat'), name: clean }] }), `${clean} added`);
    setName('');
  };
  return (
    <form className="mt-3 flex gap-2 border-t border-edge pt-4" onSubmit={add}>
      <input className="input" aria-label="New category name" placeholder="New category" value={name} onChange={(e) => setName(e.target.value)} />
      <button type="submit" className="s-btn whitespace-nowrap">Add Category</button>
    </form>
  );
}

/** One bar for the whole month's income, split by what it is planned for. */
function Plan({ incomeCents, billsCents, budgetsCents, savingsCents }: { incomeCents: number; billsCents: number; budgetsCents: number; savingsCents: number }) {
  const { money } = useApp();
  const { mark, link, active } = useLinks();
  const planned = billsCents + budgetsCents + savingsCents;
  const left = incomeCents - planned;
  const all = Math.max(incomeCents, planned);
  if (!all) return null;
  const parts = [
    { key: 'bills', name: 'Bills', cents: billsCents, colour: 'var(--b-bills)' },
    { key: 'spent', name: 'Budgets', cents: budgetsCents, colour: 'var(--b-income)' },
    { key: 'savings', name: 'Savings', cents: savingsCents, colour: 'var(--b-saved)' },
    { key: 'safe', name: 'Left Over', cents: Math.max(0, left), colour: 'var(--b-hero-edge)' },
  ].filter((p) => p.cents > 0);
  const linkFor = (p: (typeof parts)[number]) =>
    link([p.key], <TipCard title={p.name} rows={[['Each month', money(p.cents), p.colour], incomeCents > 0 && ['Share of income', `${percentOf(p.cents, incomeCents)}%`]]} />);
  return (
    <section className="card card-safe plan" aria-labelledby="plan-title">
      <div className="card-in">
        <div className="card-head">
          <div>
            <h2 id="plan-title">The Plan for {money(incomeCents)}</h2>
            <p>{left < 0 ? `${money(-left)} more is planned than comes in` : incomeCents ? `${percentOf(savingsCents, incomeCents)}% of income goes to savings` : 'Add regular pay to plan against'}</p>
          </div>
        </div>
        <div className="plan-bar" aria-hidden="true">
          {parts.map((p) => <span key={p.key} className={mark([p.key]) === 'dim' ? 'dim' : ''} {...linkFor(p)} style={{ flexGrow: p.cents, background: p.colour }} />)}
        </div>
        <ul className="plan-key">
          {parts.map((p) => (
            <li key={p.key} className={mark([p.key])} {...linkFor(p)}>
              <button type="button" data-pin aria-pressed={active === p.key}><i style={{ background: p.colour }} />{p.name}</button>
              <b>{money(p.cents)}</b>
              {incomeCents > 0 && <span>{percentOf(p.cents, incomeCents)}%</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
