import { useRef, useState, type CSSProperties } from 'react';
import { Card } from '../components/Card';
import { Editable } from '../components/Editable';
import { TipCard, type TipRow } from '../components/TipCard';
import { newId, useApp } from '../lib/app-context';
import { goalThisMonth, matchRecurring, safeToSpend, whereMoneyWent } from '../lib/budget';
import { savingsLimit, setIncome, setSavings } from '../lib/edits';
import { useLinks } from '../lib/focus';
import { goalLook } from '../lib/look';
import { arrow, formatMoney, parseMoneyToCents, percentOf } from '../lib/money';
import { useSlide } from '../lib/slide';

/** A small arrow with how much a figure has just moved. */
function Moved({ by }: { by: number }) {
  const { money } = useApp();
  if (!by) return null;
  return (
    <span className={`moved ${by > 0 ? 'more' : 'less'}`}>
      <svg viewBox="0 0 9 8" fill="currentColor" aria-hidden="true"><path d={by > 0 ? 'M4.5 0 9 8H0z' : 'M4.5 8 0 0h9z'} /></svg>
      <span className="sr">{by > 0 ? 'Up' : 'Down'} </span>
      {money(Math.abs(by))}
    </span>
  );
}

export function Safe() {
  const { state, before, today, money, isSample, open, board } = useApp();
  const [price, setPrice] = useState('');
  const safe = safeToSpend(state, today);
  const was = before ? safeToSpend(before, today) : null;
  const { safeCents, daysLeft, perDayCents } = safe;
  const priceCents = Math.max(0, parseMoneyToCents(price));
  const after = safeCents - priceCents;
  const over = safeCents < 0;
  const number = money(safeCents);
  const blank = !state.transactions.length && !state.recurring.length && !state.goals.length;

  let answer = 'Type a price to see.';
  if (priceCents > 0 && after >= 0) answer = daysLeft === 1 ? `${money(after)} left for today.` : `${money(after)} left, about ${money(Math.floor(after / daysLeft / 100) * 100)} a day.`;
  else if (priceCents > 0) answer = `${money(over ? priceCents : -after)} more than what’s safe.`;

  return (
    <>
      <Card
        id="safe"
        title="Safe to Spend"
        extra={
          isSample && (
            <span className="sample">
              <span className="s-pill">Sample Data</span>
              <button type="button" className="link" onClick={() => open({ kind: 'fresh' })}>Start Your Own</button>
            </span>
          )
        }
      >
        <div className="safe-body">
          <div className="safe-left">
            <div className="safe-line">
              <span className={`safe-num ${number.length > 6 ? 'long' : number.length > 4 ? 'mid' : ''} ${over ? 'minus' : ''}`}>{number}</span>
              <Moved by={was ? safeCents - was.safeCents : 0} />
            </div>
            <p className="safe-say">
              {blank ? (
                <b>Type an income to begin.</b>
              ) : over ? (
                <><b>Over for this month.</b> More is planned or spent than came in.</>
              ) : (
                <><b>About {money(perDayCents)} a day</b> {daysLeft === 1 ? 'today' : `for the next ${daysLeft} days`}</>
              )}
            </p>
            {!over && safe.savingsCents > 0 && safe.incomeCents > 0 && (
              <p className="safe-kept"><b className="gain">▲ {money(safe.savingsCents)} saved</b> this month, {percentOf(safe.savingsCents, safe.incomeCents)}% of income</p>
            )}
            <div className="fit">
              <div>
                <label htmlFor="price">Can It Fit?</label>
                <p aria-live="polite">
                  {priceCents > 0 && <b>{after >= 0 ? 'Yes. ' : 'Not yet. '}</b>}
                  {answer}
                </p>
              </div>
              <span className="price">
                <span aria-hidden="true">$</span>
                <input id="price" inputMode="decimal" autoComplete="off" placeholder="120" value={price} onChange={(e) => setPrice(e.target.value)} />
              </span>
            </div>
          </div>
          <Steps priceCents={priceCents} hint={!board.touched} />
        </div>
      </Card>
    </>
  );
}

/* Income fills the whole width. Bills, spending and savings each take their
   part from the left, and what is left on the right is safe. */
function Steps({ priceCents, hint }: { priceCents: number; hint: boolean }) {
  const { state, today, edit, preview, open, look, money, dark } = useApp();
  const { mark, link, active } = useLinks();
  const track = useRef<HTMLSpanElement>(null);
  const { incomeCents, billsCents, spentCents, savingsCents, safeCents, period, unpaid, perDayCents, daysLeft } = safeToSpend(state, today);
  const went = whereMoneyWent(state, today);
  const rows = matchRecurring(state, period).rows;
  const pay = rows.filter((r) => r.item.type === 'income');
  const bills = rows.filter((r) => r.item.type === 'expense');
  const range = Math.max(incomeCents, billsCents + spentCents + savingsCents, 1);
  const pct = (cents: number) => `${(cents / range) * 100}%`;
  const whole = (cents: number) => formatMoney(cents, state.settings.currency, false);
  const toPay = unpaid.reduce((s, r) => s + r.amountCents, 0);
  const most = Math.min(savingsLimit(state), Math.max(savingsCents, savingsCents + safeCents));

  const slide = useSlide({
    label: 'Savings each month',
    value: savingsCents,
    text: `${money(savingsCents)} saved, ${money(safeCents)} safe to spend`,
    max: Math.floor(most / 100) * 100,
    step: 1000,
    perPixel: () => range / (track.current?.clientWidth || 300),
    onPreview: (v) => preview(v === null ? null : (s) => setSavings(s, v)),
    onCommit: (v) => edit((s) => setSavings(s, v), `Savings set to ${money(v)}`, 'savings'),
  });

  const everyday = went.rows.map((r) => `cat:${r.categoryId}`);
  const focused = active?.startsWith('cat:') ? went.rows.find((r) => `cat:${r.categoryId}` === active) : undefined;
  const beforeFocused = focused ? went.rows.slice(0, went.rows.indexOf(focused)).reduce((s, r) => s + r.spentCents, 0) : 0;
  const trying = priceCents > 0 && safeCents > 0 ? Math.min(1, priceCents / safeCents) : 0;
  const share = (cents: number): TipRow => ['Share of income', `${percentOf(cents, incomeCents)}%`];

  const row = (key: string, name: string, tone: string, from: number, width: number, keys: string[], tips: (TipRow | false)[], value: React.ReactNode, more?: React.ReactNode) => (
    <li className={`step ${tone} ${mark([key, ...keys])}`} {...link([key, ...keys], <TipCard title={name.replace(/^[−=] /, '')} rows={tips} />)}>
      <button type="button" className="step-name" data-pin aria-pressed={active === key}>{name}</button>
      <span className="step-value">{value}</span>
      <span className="step-track" ref={key === 'savings' ? track : undefined}>
        <span className="step-bar" hidden={!width} style={{ left: pct(from), width: pct(width) }}>
          {key === 'spent' && focused && (
            <span className="share" style={{ left: `${(beforeFocused / spentCents) * 100}%`, width: `${(focused.spentCents / spentCents) * 100}%`, background: look(focused.categoryId).colour }} />
          )}
          {key === 'safe' && trying > 0 && <span className="try" style={{ width: `${trying * 100}%` }} />}
        </span>
        {key !== 'income' && width > 0 && incomeCents > 0 && (
          <span className={`step-share ${100 - ((from + width) / range) * 100 >= 20 ? 'after' : 'ahead'}`} style={{ '--from': pct(from), '--to': pct(from + width) } as CSSProperties} aria-hidden="true">
            {percentOf(width, incomeCents)}%
          </span>
        )}
        {more}
      </span>
    </li>
  );

  return (
    <div className={`steps-box ${slide.dragging ? 'sliding' : ''}`}>
      <ul className="steps" aria-label="How it is worked out">
        {row('income', 'Income', 'income', 0, incomeCents, [], [['This month', money(incomeCents)], pay.length > 0 && ['Paydays in', `${pay.filter((p) => p.paid).length} of ${pay.length}`]],
          <Editable label="Income this month" value={incomeCents} onSave={(c) => edit((s) => setIncome(s, c, period, today, () => newId('rec')), `Income set to ${money(c)}`)}>{whole(incomeCents)}</Editable>)}
        {row('bills', '− Bills', 'bills', 0, billsCents, bills.flatMap((b) => [`bill:${b.item.id}`, `cat:${b.item.categoryId}`]),
          [['Total', money(billsCents)], share(billsCents), bills.length > 0 && ['Paid', `${bills.filter((b) => b.paid).length} of ${bills.length}`], toPay > 0 && ['Still to pay', money(toPay)]], <b>{whole(billsCents)}</b>)}
        {row('spent', '− Spent', 'spent', billsCents, spentCents, everyday, [['So far', money(spentCents)], share(spentCents), went.lastCents > 0 && ['Same days last month', `${money(went.lastCents)}, ${arrow(went.change)}`]], <b>{whole(spentCents)}</b>)}
        {row('savings', '− Savings', 'saved', billsCents + spentCents, savingsCents, state.goals.map((g) => `goal:${g.id}`), [['Set aside', money(savingsCents)], share(savingsCents), ...state.goals.slice(0, 4).map((g): TipRow => [g.name, money(goalThisMonth(g)), goalLook(g, dark).colour])],
          state.goals.length ? (
            <Editable label="Savings this month" value={savingsCents} onSave={(c) => edit((s) => setSavings(s, c), `Savings set to ${money(Math.min(c, savingsLimit(state)))}`)}>{whole(savingsCents)}</Editable>
          ) : (
            <button type="button" className="ed" onClick={() => open({ kind: 'goal' })}>Add a Goal</button>
          ),
          state.goals.length > 0 && <span className="slide" style={{ left: pct(billsCents + spentCents + savingsCents) }} title="Drag to save more or less" {...slide.handle}><i /></span>)}
        {row('safe', '= Safe', safeCents < 0 ? 'minus' : 'left', safeCents < 0 ? incomeCents : range - safeCents, Math.abs(safeCents), [], [[safeCents < 0 ? 'Over by' : 'Left to spend', money(Math.abs(safeCents))], share(Math.abs(safeCents)), safeCents > 0 && ['Each day', `About ${money(perDayCents)}`], ['Days left', daysLeft]], <b>{whole(safeCents)}</b>)}
      </ul>
      {hint && <p className="hint" style={{ '--i': 1 } as CSSProperties}>Tap any number to change it, or drag a handle</p>}
    </div>
  );
}
