import { useApp } from '../lib/app-context';
import { budgetRows, goalFinish, goalThisMonth, safeToSpend, whereMoneyWent } from '../lib/budget';
import { longMonth, monthFor } from '../lib/dates';
import { arrow, percentOf } from '../lib/money';
import type { Goal } from '../types';
import { TipCard } from './TipCard';

export function GoalTip({ goal: g }: { goal: Goal }) {
  const { state, today, money } = useApp();
  const finish = goalFinish(g, monthFor(today, state.settings.monthStartDay));
  return (
    <TipCard
      title={g.name}
      rows={[
        ['Saved', `${money(g.savedCents)}, ${percentOf(g.savedCents, g.targetCents)}%`],
        ['Still to go', money(Math.max(0, g.targetCents - g.savedCents))],
        ['This month', goalThisMonth(g) ? `▲ ${money(goalThisMonth(g))}` : money(0)],
        finish && !finish.done && ['Ready by', longMonth(finish.month)],
      ]}
    />
  );
}

export function CategoryTip({ id }: { id: string }) {
  const { state, today, money, category } = useApp();
  const { period, daysLeft } = safeToSpend(state, today);
  const spent = whereMoneyWent(state, today).rows.find((x) => x.categoryId === id);
  const budget = budgetRows(state, period).find((b) => b.categoryId === id);
  return (
    <TipCard
      title={category(id)}
      rows={[
        ['Spent', money(budget?.spentCents ?? spent?.spentCents ?? 0)],
        spent && ['Share of spending', `${spent.share}%`],
        budget && ['Limit', `${money(budget.budgetCents)}, ${budget.percent}% used`],
        budget && (budget.leftCents < 0 ? ['Over by', money(-budget.leftCents)] : ['Left', `${money(budget.leftCents)}, about ${money(Math.floor(budget.leftCents / daysLeft / 100) * 100)} a day`]),
        spent && spent.lastCents > 0 && ['Same days last month', `${money(spent.lastCents)}, ${arrow(spent.change)}`],
      ]}
    />
  );
}
