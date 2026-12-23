import { PiggyBank, Plus, Trash2 } from 'lucide-react';
import { Card } from '../components/Card';
import { Editable } from '../components/Editable';
import { newId, useApp } from '../lib/app-context';
import { goalFinish, goalThisMonth } from '../lib/budget';
import { longMonth, monthFor } from '../lib/dates';
import { updateGoal } from '../lib/edits';
import { useLinks } from '../lib/focus';
import { percentOf } from '../lib/money';

const ROUND = 2 * Math.PI * 25;

export function Goals() {
  const { state, today, money, edit } = useApp();
  const { mark, link, active } = useLinks();
  const period = monthFor(today, state.settings.monthStartDay);
  const total = state.goals.reduce((s, g) => s + goalThisMonth(g), 0);

  return (
    <Card id="goals" title="Savings Goals" extra={
        <button
          type="button"
          className="add"
          aria-label="Add Goal"
          onClick={() => edit((s) => ({ ...s, goals: [...s.goals, { id: newId('goal'), name: 'New Goal', targetCents: 100000, savedCents: 0, monthlyCents: 0 }] }), 'Goal added')}
        >
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      }
      sub={state.goals.length ? `${money(total)} set aside this month` : 'Something to look forward to'}>
      <ul className="goals">
        {state.goals.map((g) => {
          const percent = percentOf(g.savedCents, g.targetCents);
          const finish = goalFinish(g, period);
          const key = `goal:${g.id}`;
          const left = Math.max(0, g.targetCents - g.savedCents);
          const when = !finish ? 'Add a monthly amount' : finish.done ? 'Goal reached' : `Ready by ${longMonth(finish.month)}`;
          const save = (change: Parameters<typeof updateGoal>[2], message: string) => edit((s) => updateGoal(s, g.id, change), message);
          return (
            <li key={g.id} className={`goal ${mark([key, 'savings'])}`} {...link([key, 'savings'], left ? `${money(left)} to go, ${money(g.monthlyCents)} a month` : 'All saved')}>
              <span className="dial">
                <svg viewBox="0 0 60 60" aria-hidden="true">
                  <circle cx="30" cy="30" r="25" />
                  <circle cx="30" cy="30" r="25" className="done" strokeDasharray={`${(Math.min(100, percent) / 100) * ROUND} ${ROUND}`} />
                </svg>
                <button type="button" data-pin aria-pressed={active === key} aria-label={`${g.name}, ${percent}% saved`}>{percent}%</button>
              </span>
              <span className="goal-name">
                <Editable kind="text" label="Goal name" value={g.name} onSave={(name) => save({ name }, `Renamed to ${name}`)}>{g.name}</Editable>
                <span>{when}</span>
              </span>
              <button type="button" className="icon-btn" aria-label={`Delete ${g.name}`} onClick={() => edit((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== g.id) }), `${g.name} deleted`)}>
                <Trash2 />
              </button>
              <span className="goal-sums">
                <Editable label={`${g.name}, saved so far`} value={g.savedCents} onSave={(savedCents) => save({ savedCents }, `${money(savedCents)} saved for ${g.name}`)}>{money(g.savedCents)}</Editable>
                <span>of</span>
                <Editable label={`${g.name}, goal`} value={g.targetCents} onSave={(targetCents) => targetCents && save({ targetCents }, `${g.name} goal is now ${money(targetCents)}`)}>{money(g.targetCents)}</Editable>
                <span className="gap" />
                <Editable label={`${g.name}, each month`} value={g.monthlyCents} onSave={(monthlyCents) => save({ monthlyCents }, `${money(monthlyCents)} a month for ${g.name}`)}>{money(g.monthlyCents)}</Editable>
                <span>a month</span>
              </span>
            </li>
          );
        })}
      </ul>
      {state.goals.length === 0 && <p className="quiet"><PiggyBank size={26} aria-hidden="true" /> Name a goal and it gets a finish date.</p>}
    </Card>
  );
}
