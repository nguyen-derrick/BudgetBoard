import type { ReactNode } from 'react';
import { useApp } from '../lib/app-context';
import type { FlowMonth, savedOverTime } from '../lib/budget';
import { averageSaved } from '../lib/budget';
import { periodLabel, shortDate } from '../lib/dates';
import { useInk } from '../lib/ink';
import { percentOf } from '../lib/money';
import { FlowBars, SavedLine } from './charts';

/** The plain takeaway for a run of months. */
export function FlowWords({ months }: { months: FlowMonth[] }) {
  const { money } = useApp();
  const average = averageSaved(months);
  if (!average) return <>Where each month’s income goes</>;
  if (average.savedCents < 0) return <>About {money(Math.round(-average.savedCents / 100) * 100)} short each month</>;
  return (
    <>
      <b className="gain">▲ {average.rate}% of income saved</b><span className="roomy">, about {money(Math.round(average.savedCents / 100) * 100)} a month</span>
    </>
  );
}

/** Income by month, split three ways, with its key and an optional table. */
export function FlowChart({ months, table }: { months: FlowMonth[]; table?: boolean }) {
  const ink = useInk();
  const { money } = useApp();
  return (
    <>
      <div className="legend" aria-hidden="true">
        <span><i style={{ background: ink.saved }} />Saved</span>
        <span><i style={{ background: ink.everyday }} />Everyday</span>
        <span><i style={{ background: ink.bills }} />Bills</span>
      </div>
      <div className="flow-chart plot"><FlowBars months={months} /></div>
      {table && (
        <Table head={['Month', 'Income', 'Bills', 'Everyday', 'Saved']}>
          {months.map((m) => (
            <tr key={m.period.min}>
              <th scope="row">{m.current ? 'So Far' : periodLabel(m.period)}</th>
              <td>{money(m.incomeCents)}</td>
              <td>{money(m.billsCents)}</td>
              <td>{money(m.everydayCents)}</td>
              <td>{m.current ? '' : <><b>{money(m.savedCents)}</b>{m.incomeCents > 0 && ` ${percentOf(m.savedCents, m.incomeCents)}%`}</>}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}

type Saved = NonNullable<ReturnType<typeof savedOverTime>>;

export function SavedWords({ saved }: { saved: Saved }) {
  const { money } = useApp();
  const { gainCents, gainPercent, points } = saved;
  const up = gainCents >= 0;
  return (
    <div className="saved-line">
      <b className="saved-num">{money(Math.round(saved.endCents / 100) * 100)}</b>
      <span>
        <b className={up ? 'gain' : 'loss'}>{up ? '▲' : '▼'} {money(Math.round(Math.abs(gainCents) / 100) * 100)}{gainPercent !== null && ` (${Math.abs(gainPercent)}%)`}</b>
        <span>saved since {shortDate(points[0].date)}</span>
      </span>
    </div>
  );
}

export function SavedChart({ saved, table }: { saved: Saved; table?: boolean }) {
  const { money } = useApp();
  return (
    <>
      <div className="saved-chart plot"><SavedLine points={saved.points} /></div>
      {table && (
        <Table head={['Date', 'Added', 'Total Saved']}>
          {saved.points.map((p, i) => (
            <tr key={p.date}>
              <th scope="row">{shortDate(p.date)}{p.planned && ', planned'}</th>
              <td>{i ? money(p.addedCents) : ''}</td>
              <td><b>{money(p.cents)}</b></td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <details className="data">
      <summary>View as a Table</summary>
      <div className="tbl-box">
        <table className="tbl">
          <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </details>
  );
}
