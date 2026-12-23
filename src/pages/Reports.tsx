import { Download, FileText } from 'lucide-react';
import { useState } from 'react';
import { CategoryTile, Change, Empty } from '../components/bits';
import { BalanceLines, MonthBars } from '../components/charts';
import { useApp } from '../lib/app-context';
import { monthlyTotals, runningBalance, whereMoneyWent } from '../lib/budget';
import { addDays, daysBetween, monthName, monthsBefore, periodLabel, shortDate } from '../lib/dates';
import { downloadCSV, downloadPDF } from '../lib/download';

export function Reports() {
  const { state, today, money, category, say } = useApp();
  const [busy, setBusy] = useState(false);
  const all = monthlyTotals(state, today, 6);
  const firstUsed = all.findIndex((m) => m.incomeCents || m.expenseCents);
  const months = firstUsed < 0 ? [] : all.slice(firstUsed);
  const full = months.filter((m) => !m.current);
  const average = full.length ? Math.round(full.reduce((s, m) => s + m.netCents, 0) / full.length) : null;

  const now = all[all.length - 1];
  const lastPeriod = monthsBefore(now.period, 1);
  const length = daysBetween(now.period.min, now.period.max) + 1;
  const soFar = daysBetween(now.period.min, today) + 1;
  const nowLine = runningBalance(state.transactions, now.period, length).map((v, i) => (i < soFar ? v : null));
  const lastLength = Math.min(length, daysBetween(lastPeriod.min, lastPeriod.max) + 1);
  const lastLine = runningBalance(state.transactions, lastPeriod, lastLength);
  const ahead = now.netCents - lastLine[Math.min(soFar, lastLine.length) - 1];
  const went = whereMoneyWent(state, today);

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
            <section className="s-card" aria-labelledby="flow-title">
              <div className="card-head">
                <div>
                  <h2 id="flow-title">{average === null ? 'Money In and Out' : average >= 0 ? `About ${money(Math.round(average / 100) * 100)} Kept Each Month` : 'More Going Out Than Coming In'}</h2>
                  <p>{full.length ? `Cash flow, average of ${full.length === 1 ? 'the last full month' : `the last ${full.length} full months`}` : 'The first month is still under way'}</p>
                </div>
              </div>
              <div className="legend mb-3">
                <span><i style={{ background: 'var(--b-saved)' }} />Money In</span>
                <span><i style={{ background: '#d98a04' }} />Money Out</span>
              </div>
              <div className="h-[250px]" role="img" aria-label="Bar chart of money in and out by month. The same numbers are in the table below.">
                <MonthBars months={months.map((m) => ({ label: monthName(m.period), inCents: m.incomeCents, outCents: m.expenseCents }))} />
              </div>
              <details className="data mt-2">
                <summary>View as a Table</summary>
                <table className="tbl">
                  <thead><tr><th scope="col">Month</th><th scope="col">In</th><th scope="col">Out</th><th scope="col">Kept</th></tr></thead>
                  <tbody>
                    {months.map((m) => (
                      <tr key={m.period.min}>
                        <td>{m.current ? 'So Far' : periodLabel(m.period)}</td>
                        <td>{money(m.incomeCents)}</td>
                        <td>{money(m.expenseCents)}</td>
                        <td>{money(m.netCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </section>

            <section className="s-card" aria-labelledby="run-title">
              <div className="card-head">
                <div>
                  <h2 id="run-title">{ahead === 0 ? 'Level With Last Month' : `${money(Math.round(Math.abs(ahead) / 100) * 100)} ${ahead > 0 ? 'Ahead of' : 'Behind'} Last Month`}</h2>
                  <p>Cash flow day by day, before savings</p>
                </div>
              </div>
              <div className="legend mb-3">
                <span><i style={{ background: 'var(--b-saved)' }} />This Month</span>
                <span><i style={{ height: 0, borderTop: '2px dashed #a79c8c', borderRadius: 0, width: 18 }} />Last Month</span>
              </div>
              <div
                className="h-[250px]"
                role="img"
                aria-label={`Line chart of the running balance. ${money(now.netCents)} so far this month, against ${money(now.netCents - ahead)} on the same day last month.`}
              >
                <BalanceLines
                  labels={nowLine.map((_, i) => shortDate(addDays(now.period.min, i)))}
                  now={nowLine}
                  last={nowLine.map((_, i) => lastLine[i] ?? null)}
                />
              </div>
            </section>
          </div>

          <section className="s-card" aria-labelledby="shift-title">
            <div className="card-head">
              <div>
                <h2 id="shift-title">What Changed Since Last Month</h2>
                <p>Everyday spending against the same days last month. Bills are left out.</p>
              </div>
            </div>
            {went.rows.length === 0 ? (
              <Empty title="Nothing Spent Yet">Everyday spending will show up here.</Empty>
            ) : (
              <ul className="rows grid gap-x-10 md:grid-cols-2">
                {went.rows.map((r) => (
                  <li key={r.categoryId} className="grid grid-cols-[38px_minmax(0,1fr)_auto_64px] items-center gap-3 py-2.5 md:[&:nth-child(2)]:border-t-0">
                    <CategoryTile id={r.categoryId} />
                    <span className="font-semibold">{category(r.categoryId)}</span>
                    <span className="num">{money(r.spentCents)}</span>
                    <Change value={r.change} what={category(r.categoryId)} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
