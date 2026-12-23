import { ArrowRight, Plus } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { CategoryTile, Change, Empty, TxRow } from '../components/bits';
import { SpendingDonut, type Slice } from '../components/charts';
import { AboutTool, Intro } from '../components/shell';
import { useApp } from '../lib/app-context';
import { budgetRows, safeToSpend, whereMoneyWent, type BudgetRow, type SafeToSpend } from '../lib/budget';
import { friendlyDate, periodLabel } from '../lib/dates';
import { colourOf } from '../lib/look';
import { formatMoney, parseMoneyToCents, percentOf } from '../lib/money';

export function Overview() {
  const { state, today, isSample, open } = useApp();
  const safe = safeToSpend(state, today);
  return (
    <>
      <Intro
        title="Know What’s Safe to Spend"
        actions={
          <>
            <button type="button" className="s-btn s-btn-main" onClick={() => open({ kind: 'transaction' })}>
              <Plus size={18} aria-hidden="true" /> Add Transaction
            </button>
            {isSample && (
              <button type="button" className="s-btn" onClick={() => open({ kind: 'fresh' })}>
                Start Your Own
              </button>
            )}
          </>
        }
      >
        Personal finance dashboard that tracks income, bills, budgets and savings, then works out what is left for the month.
        Everything stays in the browser, with no account needed.
      </Intro>
      <div className="home">
        <div className="home-top">
          <SafeCard safe={safe} />
          <WentCard />
        </div>
        <div className="home-low">
          <BudgetsCard rows={budgetRows(state, safe.period)} />
          <RecentCard />
        </div>
      </div>
      <AboutTool
        steps={[
          ['Track It', 'Add income and spending by hand, or import a CSV file from a bank.'],
          ['Plan It', 'Set a budget for each category, then add regular bills and savings goals.'],
          ['Spend It', 'Income, minus bills, spending and savings, is safe to spend.'],
          ['Report It', 'See cash flow by month and download it as a PDF or CSV.'],
        ]}
        tools={['Budgeting', 'Cash Flow', 'Financial Reporting', 'JavaScript', 'React', 'Chart.js']}
      />
    </>
  );
}

function SafeCard({ safe }: { safe: SafeToSpend }) {
  const { state, today, money, isSample, open } = useApp();
  const [price, setPrice] = useState('');
  const priceCents = Math.max(0, parseMoneyToCents(price));
  const { safeCents, daysLeft, perDayCents, unpaid } = safe;
  const after = safeCents - priceCents;
  const days = daysLeft === 1 ? 'today' : `for the next ${daysLeft} days`;
  const over = safeCents < 0;
  const number = money(safeCents);
  const blank = !state.transactions.length && !state.recurring.length && !state.goals.length;

  let answer = 'Type a price to see what it would leave.';
  if (priceCents > 0 && after >= 0) {
    const daily = Math.floor(after / daysLeft / 100) * 100;
    answer = daysLeft === 1 ? `leaves ${money(after)} for today.` : `leaves ${money(after)}, about ${money(daily)} a day.`;
  } else if (priceCents > 0) answer = `is ${money(over ? priceCents : -after)} more than what’s safe this month.`;

  return (
    <section className="s-card safe" aria-labelledby="safe-title">
      <div className="safe-top">
        <h2 id="safe-title">Safe to Spend</h2>
        <span className="flex items-center gap-3">
          <span className="text-[14px] text-dim">{periodLabel(safe.period)}</span>
          {isSample && <span className="s-pill">Sample Data</span>}
        </span>
      </div>

      <div className="safe-main">
        <div className={`safe-num ${number.length > 6 ? 'long' : ''} ${over ? 'minus' : ''}`}>{number}</div>
        <div className="safe-say">
          {blank ? (
            <>
              <b>Ready for numbers</b>Add regular pay and bills, or import a bank file.
            </>
          ) : over ? (
            <>
              <b>Over for this month</b>More is planned or spent than came in.
            </>
          ) : (
            <>
              <b>Left for this month</b>About {money(perDayCents)} a day {days}
            </>
          )}
        </div>
      </div>

      {blank ? (
        <div className="s-actions">
          <button type="button" className="s-btn" onClick={() => open({ kind: 'recurring' })}>
            <Plus size={17} aria-hidden="true" /> Add Bill or Pay
          </button>
          <button type="button" className="s-btn" onClick={() => open({ kind: 'import' })}>
            Import CSV
          </button>
        </div>
      ) : (
        <>
          <div className="flow">
            <Steps safe={safe} priceCents={priceCents} />
            {unpaid.length > 0 && (
              <p className="m-0 text-[14px] text-dim" style={{ textWrap: 'pretty' } as CSSProperties}>
                Already counted, still to pay:{' '}
                {unpaid
                  .slice(0, 3)
                  .map((r) => `${r.item.name} ${money(r.amountCents)} (${r.dueDate < today ? 'was due ' : ''}${friendlyDate(r.dueDate, today)})`.replace(/ /g, '\u00a0'))
                  .join(', ')}
                {unpaid.length > 3 ? ` and ${unpaid.length - 3} more` : ''}.
              </p>
            )}
          </div>

          <div className="afford">
            <div>
              <label htmlFor="price">Can It Fit?</label>
              <p aria-live="polite">
                {priceCents > 0 && (
                  <>
                    <b>{after >= 0 ? 'Yes.' : 'Not yet.'}</b> Spending {money(priceCents)}{' '}
                  </>
                )}
                {answer}
              </p>
            </div>
            <span className="price">
              <span aria-hidden="true">$</span>
              <input id="price" inputMode="decimal" autoComplete="off" placeholder="120" value={price} onChange={(e) => setPrice(e.target.value)} />
            </span>
          </div>
        </>
      )}
    </section>
  );
}

/* Income on the left, with bills, spending and savings each stepping down to
   what is safe. Every column sits above its own number in the sum. */
function Steps({ safe, priceCents }: { safe: SafeToSpend; priceCents: number }) {
  const { state } = useApp();
  const { incomeCents, billsCents, spentCents, savingsCents, safeCents } = safe;
  const afterBills = incomeCents - billsCents;
  const afterSpent = afterBills - spentCents;
  const low = Math.min(0, afterBills, afterSpent, safeCents);
  const range = Math.max(incomeCents - low, 1);
  const at = (cents: number) => ((cents - low) / range) * 100;

  // Each column: name, amount, sign in the sum, where the bar runs from and to, and the level it hands on.
  const columns: { name: string; cents: number; sign: string; from: number; to: number; next?: number; tone: string }[] = [
    { name: 'Income', cents: incomeCents, sign: '', from: 0, to: incomeCents, next: incomeCents, tone: 'income' },
    { name: 'Bills', cents: billsCents, sign: '−', from: afterBills, to: incomeCents, next: afterBills, tone: 'bills' },
    { name: 'Spent', cents: spentCents, sign: '−', from: afterSpent, to: afterBills, next: afterSpent, tone: 'spent' },
    { name: 'Savings', cents: savingsCents, sign: '−', from: safeCents, to: afterSpent, next: safeCents, tone: 'saved' },
    { name: 'Safe', cents: safeCents, sign: '=', from: Math.min(0, safeCents), to: Math.max(0, safeCents), tone: safeCents < 0 ? 'minus' : 'safe-left' },
  ];
  const trying = priceCents > 0 && safeCents > 0 ? Math.min(100, (priceCents / safeCents) * 100) : 0;

  return (
    <dl className="steps">
      {columns.map((c, i) => (
        <div key={c.name} className={`step ${c.tone}`} style={{ '--i': i } as CSSProperties}>
          <span className="shaft" aria-hidden="true">
            <span className="block-bar" style={{ bottom: `${at(c.from)}%`, height: `${at(c.to) - at(c.from)}%` }}>
              {i === 4 && trying > 0 && <span className="try" style={{ height: `${trying}%` }} />}
            </span>
            {c.next !== undefined && <span className="hand-on" style={{ bottom: `${at(c.next)}%` }} />}
          </span>
          <dt>
            {c.sign && <span className="op phone">{c.sign} </span>}
            {c.name}
          </dt>
          <dd>
            {c.sign && <span className="op">{c.sign} </span>}
            {formatMoney(c.cents, state.settings.currency, false)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function WentCard() {
  const { state, today, dark, money, category } = useApp();
  const [active, setActive] = useState<number | null>(null);
  const { rows, totalCents, change } = whereMoneyWent(state, today);
  const top = rows.slice(0, rows.length > 6 ? 5 : 6);
  const rest = rows.slice(top.length).reduce((s, r) => s + r.spentCents, 0);
  const slices: (Slice & { change?: number | null })[] = top.map((r) => ({
    id: r.categoryId,
    name: category(r.categoryId),
    cents: r.spentCents,
    colour: colourOf(r.categoryId, dark),
    change: r.change,
  }));
  if (rest) slices.push({ id: 'rest', name: 'Everything Else', cents: rest, colour: dark ? '#9a9082' : '#a79c8c' });
  const shown = active === null ? null : slices[active];

  return (
    <section className="s-card went" aria-labelledby="went-title">
      <div className="card-head" style={{ marginBottom: 10 }}>
        <div>
          <h2 id="went-title">Where the Money Went</h2>
          <p>Change is against the same days last month.</p>
        </div>
      </div>
      {slices.length === 0 ? (
        <Empty title="Nothing Spent Yet">Add a transaction to fill this in.</Empty>
      ) : (
        <div className="went-body">
          <div className="donut" onMouseLeave={() => setActive(null)}>
            <SpendingDonut slices={slices} active={active} onActive={setActive} />
            <div className="donut-mid">
              <b>{money(shown ? shown.cents : totalCents)}</b>
              {shown ? (
                <span>
                  {percentOf(shown.cents, totalCents)}% on {shown.name}
                </span>
              ) : (
                <span className="inline-flex items-center justify-center gap-2">
                  Spent <Change value={change} what="Total" />
                </span>
              )}
            </div>
          </div>
          <ul className="key">
            {slices.map((s, i) => (
              <li key={s.id} className={active === i ? 'on' : ''} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
                <i style={{ background: s.colour }} aria-hidden="true" />
                <span>{s.name}</span>
                <b>{money(s.cents)}</b>
                {s.change === undefined ? <span /> : <Change value={s.change} what={s.name} />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function BudgetsCard({ rows }: { rows: BudgetRow[] }) {
  const { money, category, dark } = useApp();
  const sorted = [...rows].sort((a, b) => b.percent - a.percent);
  const count = (s: BudgetRow['status']) => rows.filter((r) => r.status === s).length;
  const words = [count('over') && `${count('over')} over`, count('close') && `${count('close')} close`, count('ok') && `${count('ok')} on track`];
  return (
    <section className="s-card" aria-labelledby="budgets-title">
      <div className="card-head">
        <div>
          <h2 id="budgets-title">Budgets by Category</h2>
          <p>{words.filter(Boolean).join(', ') || 'No budgets yet'}</p>
        </div>
        <a className="link" href="#/budgets">
          Edit Budgets <ArrowRight size={16} aria-hidden="true" />
        </a>
      </div>
      {rows.length === 0 ? (
        <Empty title="No Budgets Set">Give a category a monthly limit to follow it here.</Empty>
      ) : (
        <ul className="rows">
          {sorted.slice(0, 7).map((r) => (
            <li key={r.categoryId} className="budget">
              <CategoryTile id={r.categoryId} />
              <span>
                <span className="name block">{category(r.categoryId)}</span>
                <span className="of block">
                  {money(r.spentCents)} of {money(r.budgetCents)}
                </span>
              </span>
              <span className="bar" aria-hidden="true">
                <span style={{ width: `${Math.min(100, r.percent)}%`, '--c': colourOf(r.categoryId, dark) } as CSSProperties}>
                  {r.status === 'over' && <i style={{ width: `${(-r.leftCents / r.spentCents) * 100}%` }} />}
                </span>
              </span>
              <span className="pct">{r.percent}%</span>
              <BudgetTag row={r} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function BudgetTag({ row }: { row: BudgetRow }) {
  const { money } = useApp();
  if (row.status === 'over') return <span className="tag"><span className="s-pill s-pill-bad">Over by {money(-row.leftCents)}</span></span>;
  if (row.status === 'close') return <span className="tag"><span className="s-pill s-pill-warn">Close, {money(row.leftCents)} left</span></span>;
  return <span className="tag">{money(row.leftCents)} left</span>;
}

function RecentCard() {
  const { state, today } = useApp();
  const recent = state.transactions
    .filter((t) => t.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
  return (
    <section className="s-card flex flex-col" aria-labelledby="recent-title">
      <div className="card-head" style={{ marginBottom: 6 }}>
        <h2 id="recent-title" className="pt-2">Recent Transactions</h2>
        <a className="link" href="#/transactions">
          View All <ArrowRight size={16} aria-hidden="true" />
        </a>
      </div>
      {recent.length === 0 ? (
        <Empty title="No Transactions Yet">Add one, or import a CSV file from a bank.</Empty>
      ) : (
        <ul className="rows spread">
          {recent.map((t) => (
            <li key={t.id}>
              <TxRow t={t} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
