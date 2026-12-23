import { Download, FileText } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { CategoryTile, Change, Empty, Panel } from '../components/bits';
import { PaceLines } from '../components/charts';
import { FlowChart, SavedChart, SavedWords, Table } from '../components/Money';
import { TipCard } from '../components/TipCard';
import { useApp } from '../lib/app-context';
import { averageSaved, everydayPace, monthlyFlow, savedOverTime, whereMoneyWent } from '../lib/budget';
import { addDays, daysBetween, monthFor, monthsBefore, shortDate } from '../lib/dates';
import { downloadCSV, downloadPDF } from '../lib/download';
import { useLinks } from '../lib/focus';

export function Reports() {
  const { state, today, money, category, look, say } = useApp();
  const { mark, link, active } = useLinks();
  const [busy, setBusy] = useState(false);
  const months = monthlyFlow(state, today, 6);
  const average = averageSaved(months);
  const saved = savedOverTime(state, today);

  const period = monthFor(today, state.settings.monthStartDay);
  const lastPeriod = monthsBefore(period, 1);
  const length = daysBetween(period.min, period.max) + 1;
  const lastLength = Math.min(length, daysBetween(lastPeriod.min, lastPeriod.max) + 1);
  const now = everydayPace(state, period, daysBetween(period.min, today) + 1);
  const last = everydayPace(state, lastPeriod, lastLength);
  const days = Array.from({ length }, (_, i) => shortDate(addDays(period.min, i)));
  const lastDay = last[lastLength - 1];
  const went = whereMoneyWent(state, today);
  const gap = went.totalCents - went.lastCents;
  const round = (c: number) => money(Math.round(Math.abs(c) / 100) * 100);
  const most = Math.max(1, ...went.rows.map((x) => Math.max(x.spentCents, x.lastCents)));

  const getPDF = async () => {
    setBusy(true);
    try {
      await downloadPDF(state, today);
      say('PDF report downloaded');
    } catch {
      say('The PDF could not be made. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Reports</h1>
          <p>Cash flow by month, what changed, and a PDF of this month to print or share.</p>
        </div>
        <div className="s-actions">
          <button type="button" className="s-btn s-btn-main" onClick={getPDF} disabled={busy}>
            <FileText size={17} aria-hidden="true" /> {busy ? 'Preparing…' : 'Download PDF'}
          </button>
          <button type="button" className="s-btn" onClick={() => { downloadCSV(state, today); say('CSV file downloaded'); }}>
            <Download size={17} aria-hidden="true" /> Export CSV
          </button>
        </div>
      </div>

      {months.length === 0 ? (
        <section className="s-card"><Empty title="Nothing to Report Yet">Add transactions and the charts will fill in.</Empty></section>
      ) : (
        <div className="grid gap-4">
          <div className="two">
            <Panel
              id="flow-title"
              title={!average ? 'Where the Money Goes' : average.savedCents >= 0 ? `${average.rate}% of Income Saved` : 'More Going Out Than Coming In'}
              sub={average ? `About ${round(average.savedCents)} ${average.savedCents < 0 ? 'short' : 'saved'} a month, over ${average.months} full ${average.months === 1 ? 'month' : 'months'}` : 'The first month is still under way'}
            >
              <FlowChart months={months} table />
            </Panel>
            <Panel id="saved-title" tone="card-goals" title="Total Saved" sub={saved ? 'Dashed is what this month plans to add' : 'Fills in after the first full month'}>
              {saved ? <><SavedWords saved={saved} /><SavedChart saved={saved} table /></> : <Empty title="Nothing Saved Yet">Add pay and spending to see savings build up.</Empty>}
            </Panel>
          </div>

          <div className="two">
            <Panel
              id="run-title"
              title={!lastDay ? 'Everyday Spending' : gap === 0 ? 'Level With Last Month' : `${round(gap)} ${gap < 0 ? 'Less' : 'More'} Than Last Month`}
              sub="Everyday spending so far. Bills are left out."
            >
              <div className="pace-chart plot">
                <PaceLines days={days} now={now} last={days.map((_, i) => (lastDay ? last[i] ?? null : null))} />
              </div>
              <Table head={['By', 'This Month', 'Last Month']}>
                {days.map((d, i) => (i % 7 === 6 || i === now.length - 1 || i === length - 1) && (
                  <tr key={d}>
                    <th scope="row">{d}</th>
                    <td>{now[i] === undefined ? '' : money(now[i])}</td>
                    <td>{last[i] === undefined ? '' : money(last[i])}</td>
                  </tr>
                ))}
              </Table>
            </Panel>

            <Panel id="shift-title" tone="card-month" title="What Changed" sub="Against the same days last month">
              {went.rows.length === 0 ? (
                <Empty title="Nothing Spent Yet">Everyday spending will show up here.</Empty>
              ) : (
                <>
                  <ul className="shifts">
                    {went.rows.map((x) => {
                      const { colour } = look(x.categoryId);
                      const key = `cat:${x.categoryId}`;
                      const by = x.spentCents - x.lastCents;
                      const tip = (
                        <TipCard
                          title={category(x.categoryId)}
                          rows={[
                            ['This month', money(x.spentCents), colour],
                            ['Same days last month', money(x.lastCents)],
                            by !== 0 && [by < 0 ? 'Less' : 'More', `${by < 0 ? '▼' : '▲'} ${money(Math.abs(by))}`],
                            ['Share of spending', `${x.share}%`],
                          ]}
                        />
                      );
                      return (
                        <li key={x.categoryId} className={`shift ${mark([key])}`} {...link([key], tip)} style={{ '--c': colour } as CSSProperties}>
                          <CategoryTile id={x.categoryId} />
                          <button type="button" data-pin aria-pressed={active === key}>{category(x.categoryId)}</button>
                          <span className="num">{money(x.spentCents)}</span>
                          <Change value={x.change} what={category(x.categoryId)} />
                          <span className="shift-bar" aria-hidden="true">
                            <span style={{ width: `${(x.spentCents / most) * 100}%` }} />
                            {x.lastCents > 0 && <i style={{ left: `${(x.lastCents / most) * 100}%` }} />}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="shift-key" aria-hidden="true"><i /> Last month</p>
                </>
              )}
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
