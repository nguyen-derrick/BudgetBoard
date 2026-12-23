import { ArrowRight } from 'lucide-react';
import { Card } from '../components/Card';
import { MonthBars } from '../components/charts';
import { useApp } from '../lib/app-context';
import { monthlyTotals } from '../lib/budget';
import { monthName } from '../lib/dates';

export function Flow() {
  const { state, today, money } = useApp();
  const months = monthlyTotals(state, today, 6).filter((m) => m.current || m.incomeCents || m.expenseCents);
  const full = months.filter((m) => !m.current);
  const average = full.length ? Math.round(full.reduce((s, m) => s + m.netCents, 0) / full.length / 100) * 100 : null;
  return (
    <Card
      id="flow"
      title="Cash Flow"
      sub={average === null ? 'Money in and out by month' : average >= 0 ? `About ${money(average)} kept each month` : `About ${money(-average)} short each month`}
      extra={<a className="link" href="#/reports">Reports <ArrowRight size={16} aria-hidden="true" /></a>}
    >
      <div className="legend">
        <span><i style={{ background: 'var(--b-saved)' }} />Money In</span>
        <span><i style={{ background: '#d98a04' }} />Money Out</span>
      </div>
      <div className="flow-chart" role="img" aria-label="Bar chart of money in and out by month. The numbers are in a table under Reports.">
        <MonthBars months={months.map((m) => ({ label: monthName(m.period), inCents: m.incomeCents, outCents: m.expenseCents }))} />
      </div>
    </Card>
  );
}
