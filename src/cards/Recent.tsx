import { ArrowRight } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Card } from '../components/Card';
import { Editable } from '../components/Editable';
import { useApp } from '../lib/app-context';
import { matchRecurring } from '../lib/budget';
import { friendlyDate, inPeriod, monthFor } from '../lib/dates';
import { useLinks } from '../lib/focus';

export function Recent() {
  const { state, today, category, look, exact, edit, open } = useApp();
  const { mark, link, pinned } = useLinks();
  const period = monthFor(today, state.settings.monthStartDay);
  const billOf = new Map(matchRecurring(state, period).rows.flatMap((r) => r.paymentIds.map((id) => [id, r.item] as const)));
  const picked = pinned?.startsWith('cat:') ? pinned.slice(4) : null;
  const recent = state.transactions
    .filter((t) => t.date <= today && (!picked || (t.categoryId === picked && inPeriod(t.date, period))))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  return (
    <Card
      id="recent"
      title={picked ? `${category(picked)} This Month` : 'Recent Transactions'}
      extra={<a className="link" href="#/transactions">View All <ArrowRight size={16} aria-hidden="true" /></a>}
    >
      {recent.length === 0 ? (
        <p className="quiet">{picked ? 'Nothing here this month.' : 'Add a transaction, or import a bank file.'}</p>
      ) : (
        <ul className="recent">
          {recent.map((t) => {
            const { icon: Icon, colour } = look(t.categoryId);
            const item = billOf.get(t.id);
            const main = t.type === 'income' ? 'income' : item ? `bill:${item.id}` : `cat:${t.categoryId}`;
            const keys = [main, `cat:${t.categoryId}`, `day:${t.date}`, t.type === 'income' ? 'income' : item ? 'bills' : 'spent'];
            return (
              <li key={t.id} className={`recent-row ${mark(keys)}`} {...link(keys)} style={{ '--c': colour } as CSSProperties}>
                <span className="tile" aria-hidden="true"><Icon /></span>
                <button type="button" className="recent-name" onClick={() => open({ kind: 'transaction', id: t.id })} aria-label={`Edit ${t.merchant}`}>
                  <span>{t.merchant}</span>
                  <small>{friendlyDate(t.date, today)}, {category(t.categoryId)}</small>
                </button>
                <span className={`recent-amt ${t.type === 'income' ? 'in' : ''}`}>
                  {t.type === 'income' ? '+' : '−'}
                  <Editable
                    label={`${t.merchant} amount`}
                    value={t.amountCents}
                    onSave={(c) => c && edit((s) => ({ ...s, transactions: s.transactions.map((x) => (x.id === t.id ? { ...x, amountCents: c } : x)) }), `${t.merchant} is now ${exact(c)}`)}
                  >
                    {exact(t.amountCents)}
                  </Editable>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
