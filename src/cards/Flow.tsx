import { ArrowRight } from 'lucide-react';
import { Card } from '../components/Card';
import { FlowChart, FlowWords } from '../components/Money';
import { useApp } from '../lib/app-context';
import { monthlyFlow } from '../lib/budget';

export function Flow() {
  const { state, today } = useApp();
  const months = monthlyFlow(state, today, 6);
  return (
    <Card
      id="flow"
      title="Cash Flow"
      sub={months.length ? <FlowWords months={months} /> : 'Where each month’s income goes'}
      extra={<a className="link" href="#/reports">Reports <ArrowRight size={16} aria-hidden="true" /></a>}
    >
      {months.length ? <FlowChart months={months} /> : <p className="quiet">Add pay and spending to see each month here.</p>}
    </Card>
  );
}
