import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Card } from '../components/Card';
import { Change } from '../components/bits';
import { SpendingDonut, type Slice } from '../components/charts';
import { Editable } from '../components/Editable';
import { newId, useApp } from '../lib/app-context';
import { budgetRows, safeToSpend, whereMoneyWent } from '../lib/budget';
import { removeCategory, updateCategory } from '../lib/edits';
import { useLinks } from '../lib/focus';
import { COLOURS, ICONS } from '../lib/look';
import { formatMoney, percentOf } from '../lib/money';
import { useSlide } from '../lib/slide';

type Row = { id: string; limit: number; spent: number; percent: number; status: 'over' | 'close' | 'ok' | 'none'; change: number | null | undefined };

export function Spending() {
  const { state, today, money, category, look, edit } = useApp();
  const { active, point, pin } = useLinks();
  const whole = (cents: number) => formatMoney(cents, state.settings.currency, false);
  const [open, setOpen] = useState<string | null>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const { period, daysLeft } = safeToSpend(state, today);
  const went = whereMoneyWent(state, today);
  const budgets = budgetRows(state, period);

  const rows: Row[] = [
    ...budgets.map((b) => ({ id: b.categoryId, limit: b.budgetCents, spent: b.spentCents, percent: b.percent, status: b.status, change: went.rows.find((r) => r.categoryId === b.categoryId)?.change })),
    ...went.rows.filter((r) => !budgets.some((b) => b.categoryId === r.categoryId)).map((r) => ({ id: r.categoryId, limit: 0, spent: r.spentCents, percent: 0, status: 'none' as const, change: r.change })),
  ];
  const known = new Set(rows.map((r) => r.id));
  if (open && !known.has(open)) rows.push({ id: open, limit: 0, spent: 0, percent: 0, status: 'none', change: undefined });

  const count = (s: Row['status']) => rows.filter((r) => r.status === s).length;
  const words = [count('over') && `${count('over')} over`, count('close') && `${count('close')} close`, count('ok') && `${count('ok')} on track`].filter(Boolean).join(', ');

  const slices: Slice[] = went.rows.map((r) => ({ id: r.categoryId, name: category(r.categoryId), cents: r.spentCents, colour: look(r.categoryId).colour }));
  const at = slices.findIndex((s) => `cat:${s.id}` === active);
  const shown = at < 0 ? null : went.rows[at];
  const tipFor = (r: Row) => {
    const left = r.limit - r.spent;
    if (r.status === 'none') return `${money(r.spent)} spent, no limit yet`;
    if (left < 0) return `${money(-left)} over the limit`;
    return `${money(left)} left, about ${money(Math.floor(left / daysLeft / 100) * 100)} a day`;
  };

  const add = () => {
    const id = newId('cat');
    const used = new Set(rows.map((r) => look(r.id).colourName));
    const colour = Object.keys(COLOURS).find((c) => !used.has(c)) ?? 'Orange';
    edit((s) => ({ ...s, categories: [...s.categories, { id, name: 'New Category', monthlyBudgetCents: 10000, colour, icon: 'Star' }] }), 'Category added');
    setOpen(id);
  };

  return (
    <Card id="spending" title="Spending and Budgets" sub={words || 'No budgets yet'}
      extra={
        <button type="button" className="add" aria-label="Add Category" onClick={add}>
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      }
    >
      <div className="spend-body">
        <div className="donut" ref={canvas} onPointerLeave={(e) => e.pointerType === 'mouse' && point(null)}>
          {slices.length ? (
            <SpendingDonut
              slices={slices}
              active={at < 0 ? null : at}
              onActive={(i) => {
                const r = i === null ? undefined : rows.find((x) => x.id === slices[i].id);
                if (i === null || !r) point(null);
                else if (`cat:${slices[i].id}` !== active) point(`cat:${slices[i].id}`, tipFor(r), canvas.current?.getBoundingClientRect());
              }}
              onPick={(i) => {
                const r = rows.find((x) => x.id === slices[i].id);
                pin(`cat:${slices[i].id}`, r && tipFor(r), canvas.current?.getBoundingClientRect());
              }}
            />
          ) : (
            <span className="donut-empty" />
          )}
          <div className="donut-mid">
            <b>{whole(shown ? shown.spentCents : went.totalCents)}</b>
            <span>{shown ? `${percentOf(shown.spentCents, went.totalCents)}% on ${category(shown.categoryId)}` : 'spent so far'}</span>
            {went.totalCents > 0 && <Change value={shown ? shown.change : went.change} what={shown ? category(shown.categoryId) : 'Total'} />}
          </div>
        </div>
        <div className="spend-list">
          <ul>
            {rows.map((r) => (
              <BudgetRow key={r.id} row={r} tip={tipFor(r)} open={open === r.id} onOpen={() => setOpen(open === r.id ? null : r.id)} />
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}

function BudgetRow({ row, tip, open, onOpen }: { row: Row; tip: string; open: boolean; onOpen: () => void }) {
  const { state, category, look, money, edit, preview } = useApp();
  const { mark, link, active } = useLinks();
  const track = useRef<HTMLSpanElement>(null);
  const frozen = useRef(0);
  const { colour, icon: Icon } = look(row.id);
  const name = category(row.id);
  const key = `cat:${row.id}`;
  // Room past the limit, so it can be dragged further. Held still during a drag.
  const roomy = Math.max(row.limit * 1.32, row.spent * 1.06, 1000);

  const slide = useSlide({
    label: `${name} limit`,
    value: row.limit,
    text: `${money(row.limit)}, ${row.percent}% used`,
    max: 10_000_00,
    step: row.limit >= 20000 ? 1000 : 500,
    perPixel: () => frozen.current / (track.current?.clientWidth || 200),
    onStart: () => (frozen.current = roomy),
    onPreview: (v) => preview(v === null ? null : (s) => updateCategory(s, row.id, { monthlyBudgetCents: Math.min(v, frozen.current) })),
    onCommit: (v) => edit((s) => updateCategory(s, row.id, { monthlyBudgetCents: v }), `${name} limit is now ${money(v)}`, `limit-${row.id}`),
  });
  const scale = slide.dragging ? frozen.current : roomy;
  const pct = (cents: number) => `${Math.min(100, (cents / scale) * 100)}%`;
  const left = row.limit - row.spent;
  const inside = Math.min(row.spent, row.limit);

  return (
    <li className={`cat ${mark([key, 'spent'])} ${slide.dragging ? 'sliding' : ''}`} {...link([key, 'spent'], tip)} style={{ '--c': colour } as CSSProperties}>
      <button type="button" className="tile" aria-label={`Change the name, colour or icon of ${name}`} aria-expanded={open} onClick={onOpen}>
        <Icon aria-hidden="true" />
      </button>
      <span className="cat-name">
        <button type="button" data-pin aria-pressed={active === key}>{name}</button>
        <span>
          {row.status === 'over' ? <span className="s-pill s-pill-bad">Over by {money(-left)}</span>
            : row.status === 'close' ? <span className="s-pill s-pill-warn">Close, {money(left)} left</span>
            : row.status === 'ok' ? `${money(left)} left` : `${money(row.spent)} spent`}
        </span>
      </span>
      {row.limit > 0 ? (
        <>
          <span className="track" ref={track}>
            <span className="limit" style={{ width: pct(row.limit) }} />
            <span className="fill" hidden={!inside} style={{ width: pct(inside) }} />
            {left < 0 && <span className="past" style={{ left: pct(row.limit), width: pct(-left) }} />}
            <span className="slide" style={{ left: pct(row.limit) }} title="Drag to change the limit" {...slide.handle}><i /></span>
          </span>
          <span className="cat-pct">{row.percent}%</span>
        </>
      ) : (
        <span className="track" />
      )}
      <span className="cat-of">
        {row.limit > 0 && <span>{formatMoney(row.spent, state.settings.currency, false)} of</span>}
        <Editable label={`${name} limit`} value={row.limit} onSave={(c) => edit((s) => updateCategory(s, row.id, { monthlyBudgetCents: c }), c ? `${name} limit is now ${money(c)}` : `${name} has no limit`)}>
          {row.limit > 0 ? money(row.limit) : 'Set a Limit'}
        </Editable>
      </span>
      {open && <CategoryEditor id={row.id} onDone={onOpen} />}
    </li>
  );
}

function CategoryEditor({ id, onDone }: { id: string; onDone: () => void }) {
  const { category, look, edit, dark } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const name = category(id);
  const now = look(id);
  useEffect(() => {
    input.current?.focus({ preventScroll: true });
    input.current?.select();
    // Clicking anywhere else closes it. The row's own button already does.
    const away = (e: PointerEvent) => {
      const at = e.target as HTMLElement;
      if (!input.current?.closest('.cat')?.contains(at) && !at.closest('.toast')) done.current();
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, []);
  const rename = () => {
    const text = input.current?.value.trim();
    if (text && text !== name) edit((s) => updateCategory(s, id, { name: text }), `Renamed to ${text}`);
    else if (input.current) input.current.value = name;
  };

  return (
    <div className="cat-edit">
      <label className="field">
        Name
        <input ref={input} className="input" defaultValue={name} maxLength={30} onBlur={rename} onKeyDown={(e) => { if (e.key === 'Enter') { rename(); onDone(); } if (e.key === 'Escape') onDone(); }} />
      </label>
      <fieldset className="field">
        <legend>Colour</legend>
        <div className="swatches">
          {Object.entries(COLOURS).map(([c, hex]) => (
            <label key={c} className="swatch" title={c} style={{ '--sw': hex[dark ? 1 : 0] } as CSSProperties}>
              <input type="radio" name={`colour-${id}`} aria-label={c} checked={now.colourName === c} onChange={() => edit((s) => updateCategory(s, id, { colour: c }), `${name} is now ${c.toLowerCase()}`)} />
              <span aria-hidden="true" />
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="field">
        <legend>Icon</legend>
        <div className="icons">
          {Object.entries(ICONS).map(([n, Icon]) => (
            <label key={n} title={n}>
              <input type="radio" name={`icon-${id}`} aria-label={n} checked={now.iconName === n} onChange={() => edit((s) => updateCategory(s, id, { icon: n }), `${name} icon changed`)} />
              <span aria-hidden="true"><Icon size={20} /></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="cat-edit-end">
        {id !== 'cat_other' && (
          <button type="button" className="s-btn danger" onClick={() => { onDone(); edit((s) => removeCategory(s, id), `${name} deleted, its spending moved to Other`); }}>
            <Trash2 size={17} aria-hidden="true" /> Delete
          </button>
        )}
        <button type="button" className="s-btn" onClick={onDone}>Done</button>
      </div>
    </div>
  );
}
