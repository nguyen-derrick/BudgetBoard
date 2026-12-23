import { Check, Plus } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { Card } from '../components/Card';
import { Editable } from '../components/Editable';
import { TipCard } from '../components/TipCard';
import { newId, useApp } from '../lib/app-context';
import { matchRecurring } from '../lib/budget';
import { daysBetween, friendlyDate, monthFor, shortDate } from '../lib/dates';
import { setRecurringAmount, togglePaid } from '../lib/edits';
import { useLinks } from '../lib/focus';
import { percentOf } from '../lib/money';

const FEW = 6;

export function Bills() {
  const { state, today, money, edit, open, look } = useApp();
  const { mark, link, active } = useLinks();
  const [all, setAll] = useState(false);
  const period = monthFor(today, state.settings.monthStartDay);
  const bills = matchRecurring(state, period).rows.filter((r) => r.item.type === 'expense');
  // Unpaid bills come first. The order then holds still, so a bill stays put when it is ticked.
  const [first] = useState(() => new Map([...bills.filter((b) => !b.paid), ...bills.filter((b) => b.paid)].map((b, i) => [b.item.id, i])));
  const sorted = [...bills].sort((a, b) => (first.get(a.item.id) ?? -1) - (first.get(b.item.id) ?? -1));
  const total = bills.reduce((s, b) => s + b.amountCents, 0);
  const toPay = bills.filter((b) => !b.paid).reduce((s, b) => s + b.amountCents, 0);

  return (
    <Card
      id="bills"
      title="Bills"
      extra={
        <button type="button" className="add" aria-label="Add Bill or Pay" onClick={() => open({ kind: 'recurring' })}>
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      }
      sub={!bills.length ? 'Counted once, paid or not' : toPay ? `${money(toPay)} still to pay` : 'All paid this month'}>
      {bills.length === 0 && <p className="quiet">Add rent, subscriptions and regular pay.</p>}
      <ul className={`bill-list ${all ? 'all' : ''}`}>
        {(all ? sorted : sorted.slice(0, FEW)).map((b) => {
          const { item } = b;
          const { icon: Icon, colour } = look(item.categoryId);
          const key = `bill:${item.id}`;
          const gap = daysBetween(today, b.dueDate);
          const tip = (
            <TipCard
              title={item.name}
              rows={[
                ['Amount', money(b.amountCents)],
                b.paid ? ['Paid', shortDate(b.paidDate!)] : [gap < 0 ? 'Was due' : 'Due', gap > 0 ? `${shortDate(b.dueDate)}, in ${gap} ${gap === 1 ? 'day' : 'days'}` : gap === 0 ? 'Today' : shortDate(b.dueDate)],
                total > 0 && ['Share of bills', `${percentOf(b.amountCents, total)}%`],
              ]}
            />
          );
          return (
            <li key={item.id} className={`bill-row ${b.paid ? 'paid' : ''} ${mark([key, 'bills', `cat:${item.categoryId}`])}`} {...link([key, 'bills'], tip)} style={{ '--c': colour } as CSSProperties}>
              <button
                type="button"
                className="tick"
                aria-pressed={b.paid}
                aria-label={`${item.name} paid`}
                title={b.paid ? 'Mark as not paid' : 'Mark as paid'}
                onClick={() => edit((s) => togglePaid(s, item.id, period, today, () => newId('tx')), b.paid ? `${item.name} is not paid yet` : `${item.name} paid`)}
              >
                <span>{b.paid ? <Check size={17} strokeWidth={3} aria-hidden="true" /> : <Icon size={18} aria-hidden="true" />}</span>
              </button>
              <span className="bill-name">
                <button type="button" data-pin aria-pressed={active === key}>{item.name}</button>
                <span>{b.paid ? `Paid ${shortDate(b.paidDate!)}` : `${gap < 0 ? 'Was due' : 'Due'} ${friendlyDate(b.dueDate, today)}`}</span>
              </span>
              <Editable label={`${item.name} amount`} value={b.amountCents} onSave={(c) => c && edit((s) => setRecurringAmount(s, item.id, c, period), `${item.name} is now ${money(c)}`)}>{money(b.amountCents)}</Editable>
            </li>
          );
        })}
      </ul>
      {sorted.length > 3 && (
        <button type="button" className={`link more-link ${sorted.length > FEW ? '' : 'phone-only'}`} aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show Fewer' : `Show All ${sorted.length}`}
        </button>
      )}
    </Card>
  );
}
