import { Plus } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Card } from '../components/Card';
import { useApp } from '../lib/app-context';
import { daysOf, type Day } from '../lib/budget';
import { dayOfMonth, friendlyDate, monthFor, periodLabel, shortDate, weekday } from '../lib/dates';
import { useLinks } from '../lib/focus';

export function Month() {
  const { state, today, money, open, category } = useApp();
  const { active, pinned, mark, link } = useLinks();
  const period = monthFor(today, state.settings.monthStartDay);
  const days = daysOf(state, period);
  const most = Math.max(1, ...days.map((d) => d.spentCents));

  const words = (d: Day) => {
    const parts = [
      d.incomeCents > 0 && `${d.pay.length && !d.pay[0].paid ? 'payday, ' : ''}+${money(d.incomeCents)}`,
      ...d.bills.map((b) => `${b.item.name} ${money(b.amountCents)}${b.paid ? '' : ' due'}`),
      d.spentCents > 0 && `${money(d.spentCents)} spent`,
    ].filter(Boolean);
    return parts.length ? parts.join(', ') : d.date > today ? 'Nothing due' : 'Nothing spent';
  };
  const chosen = days.find((d) => `day:${d.date}` === active);
  const next = days.find((d) => d.date >= today && d.bills.some((b) => !b.paid));

  return (
    <Card id="month" title="This Month" extra={<span className="when">{periodLabel(period)}</span>}>
      <div className="cal" role="group" aria-label="Days of this month">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="cal-head" aria-hidden="true">{d}</span>)}
        {days.map((d, i) => {
          const empty = !d.incomeCents && !d.bills.length && !d.spentCents;
          const cats = d.transactions.map((t) => `cat:${t.categoryId}`);
          const keys = [`day:${d.date}`, ...cats, ...d.bills.flatMap((b) => ['bills', `bill:${b.item.id}`]), ...(d.incomeCents ? ['income'] : []), ...(d.spentCents ? ['spent'] : [])];
          const linked = link(keys, `${shortDate(d.date)}: ${words(d)}`);
          return (
            <button
              key={d.date}
              type="button"
              data-pin
              {...linked}
              onClick={empty ? () => open({ kind: 'transaction', date: d.date }) : linked.onClick}
              className={`day ${d.date === today ? 'today' : ''} ${d.date > today ? 'ahead' : ''} ${mark(keys)}`}
              style={{ gridColumnStart: i === 0 ? weekday(d.date) + 1 : undefined, '--heat': `${d.spentCents ? Math.round(18 + (d.spentCents / most) * 52) : 0}%` } as CSSProperties}
              aria-label={`${shortDate(d.date)}, ${words(d)}${empty ? '. Add something' : ''}`}
              aria-pressed={empty ? undefined : pinned === `day:${d.date}`}
            >
              {dayOfMonth(d.date)}
              <span className="marks" aria-hidden="true">
                {d.incomeCents > 0 && <i className="pay" />}
                {d.bills.slice(0, 2).map((b) => <i key={b.item.id} className={b.paid ? 'bill' : 'bill due'} />)}
              </span>
            </button>
          );
        })}
      </div>
      <div className="cal-key" aria-hidden="true">
        <span><i className="pay" /> Payday</span>
        <span><i className="bill" /> Bill</span>
        <span><i className="heat" /> Spending</span>
      </div>
      <div className="cal-say">
        {chosen ? (
          <>
            <span><b>{friendlyDate(chosen.date, today)}:</b> {words(chosen)}{chosen.transactions.length ? ` on ${[...new Set(chosen.transactions.filter((t) => t.type === 'expense').map((t) => category(t.categoryId)))].slice(0, 2).join(' and ')}`.replace(/ on $/, '') : ''}</span>
            {pinned && <button type="button" className="link" data-link="day" onClick={() => open({ kind: 'transaction', date: chosen.date })}><Plus size={16} aria-hidden="true" /> Add</button>}
          </>
        ) : next ? (
          <span><b>Next up:</b> {next.bills.filter((b) => !b.paid).map((b) => `${b.item.name} ${money(b.amountCents)}`).join(', ')}, {friendlyDate(next.date, today)}</span>
        ) : (
          <span>Nothing left to pay this month</span>
        )}
      </div>
    </Card>
  );
}
