import { PiggyBank, Plus } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { Card } from '../components/Card';
import { Editable } from '../components/Editable';
import { LookEditor } from '../components/LookEditor';
import { SavedChart, SavedWords } from '../components/Money';
import { TipCard } from '../components/TipCard';
import { newId, useApp } from '../lib/app-context';
import { goalFinish, goalThisMonth, savedOverTime } from '../lib/budget';
import { longMonth, monthFor } from '../lib/dates';
import { updateGoal } from '../lib/edits';
import { useLinks } from '../lib/focus';
import { COLOURS, goalLook } from '../lib/look';
import { percentOf } from '../lib/money';
import type { Goal } from '../types';

const ROUND = 2 * Math.PI * 25;

export function Goals() {
  const { state, today, money, edit } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const total = state.goals.reduce((s, g) => s + goalThisMonth(g), 0);
  const saved = state.goals.length ? savedOverTime(state, today) : null;

  const add = () => {
    const id = newId('goal');
    const used = new Set(state.goals.map((g) => goalLook(g, false).colourName));
    const colour = Object.keys(COLOURS).find((c) => !used.has(c)) ?? 'Orange';
    edit((s) => ({ ...s, goals: [...s.goals, { id, name: 'New Goal', targetCents: 100000, savedCents: 0, monthlyCents: 0, colour, icon: 'Star' }] }), 'Goal added');
    setOpen(id);
  };

  return (
    <Card id="goals" title="Savings Goals" extra={
        <button type="button" className="add" aria-label="Add Goal" onClick={add}>
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      }
      sub={state.goals.length ? `${money(total)} set aside this month` : 'Something to look forward to'}>
      <div className={`goals-body ${saved ? '' : 'plain'}`}>
        {saved && (
          <div className="saved-box">
            <SavedWords saved={saved} />
            <SavedChart saved={saved} />
          </div>
        )}
        <ul className="goals">
          {state.goals.map((g) => (
            <GoalRow key={g.id} goal={g} open={open === g.id} onOpen={() => setOpen(open === g.id ? null : g.id)} />
          ))}
        </ul>
      </div>
      {state.goals.length === 0 && <p className="quiet"><PiggyBank size={26} aria-hidden="true" /> Name a goal and it gets a finish date.</p>}
    </Card>
  );
}

function GoalRow({ goal: g, open, onOpen }: { goal: Goal; open: boolean; onOpen: () => void }) {
  const { state, today, money, edit, dark } = useApp();
  const { mark, link, active } = useLinks();
  const look = goalLook(g, dark);
  const Icon = look.icon;
  const percent = percentOf(g.savedCents, g.targetCents);
  const finish = goalFinish(g, monthFor(today, state.settings.monthStartDay));
  const key = `goal:${g.id}`;
  const left = Math.max(0, g.targetCents - g.savedCents);
  const when = !finish ? 'Add a monthly amount' : finish.done ? 'Goal reached' : `Ready by ${longMonth(finish.month)}`;
  const save = (change: Parameters<typeof updateGoal>[2], message: string) => edit((s) => updateGoal(s, g.id, change), message);
  const tip = (
    <TipCard
      title={g.name}
      rows={[
        ['Saved', `${money(g.savedCents)}, ${percent}%`],
        ['Still to go', money(left)],
        ['This month', goalThisMonth(g) ? `▲ ${money(goalThisMonth(g))}` : money(0)],
        finish && !finish.done && ['Ready by', longMonth(finish.month)],
      ]}
    />
  );
  return (
    <li className={`goal ${mark([key, 'savings'])}`} {...link([key, 'savings'], tip)} style={{ '--c': look.colour } as CSSProperties}>
      <span className="dial">
        <svg viewBox="0 0 60 60" aria-hidden="true">
          <circle cx="30" cy="30" r="25" />
          <circle cx="30" cy="30" r="25" className="done" strokeDasharray={`${(Math.min(100, percent) / 100) * ROUND} ${ROUND}`} />
        </svg>
        <button type="button" aria-label={`Change the name, colour or icon of ${g.name}`} aria-expanded={open} onClick={onOpen}><Icon aria-hidden="true" /></button>
      </span>
      <span className="goal-name">
        <Editable kind="text" label="Goal name" value={g.name} onSave={(name) => save({ name }, `Renamed to ${name}`)}>{g.name}</Editable>
        <span>{when}</span>
      </span>
      <button type="button" className="goal-pct" data-pin aria-pressed={active === key} aria-label={`${g.name}, ${percent}% saved`}>{percent}%</button>
      <span className="goal-sums">
        <Editable label={`${g.name}, saved so far`} value={g.savedCents} onSave={(savedCents) => save({ savedCents }, `${money(savedCents)} saved for ${g.name}`)}>{money(g.savedCents)}</Editable>
        <span>of</span>
        <Editable label={`${g.name}, goal`} value={g.targetCents} onSave={(targetCents) => targetCents && save({ targetCents }, `${g.name} goal is now ${money(targetCents)}`)}>{money(g.targetCents)}</Editable>
        <span className="gap" />
        <Editable label={`${g.name}, each month`} value={g.monthlyCents} onSave={(monthlyCents) => save({ monthlyCents }, `${money(monthlyCents)} a month for ${g.name}`)}>{money(g.monthlyCents)}</Editable>
        <span>a month</span>
      </span>
      {open && (
        <LookEditor
          id={g.id}
          name={g.name}
          look={look}
          onChange={save}
          onDelete={() => edit((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== g.id) }), `${g.name} deleted`)}
          onDone={onOpen}
        />
      )}
    </li>
  );
}
