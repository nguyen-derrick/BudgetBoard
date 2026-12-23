import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useApp } from '../lib/app-context';
import { friendlyDate } from '../lib/dates';
import type { BudgetRow } from '../lib/budget';
import type { Transaction } from '../types';

export function CategoryTile({ id }: { id: string }) {
  const { icon: Icon, colour } = useApp().look(id);
  return (
    <span className="tile" style={{ '--c': colour } as CSSProperties} aria-hidden="true">
      <Icon />
    </span>
  );
}

/** Up or down against last month. Spending more is red, spending less is green. */
export function Change({ value, what }: { value: number | null; what: string }) {
  if (value === null) return <span className="change flat">New</span>;
  if (value === 0) return <span className="change flat">Same</span>;
  const up = value > 0;
  return (
    <span className={`change ${up ? 'up' : 'down'}`}>
      <svg viewBox="0 0 9 8" fill="currentColor" aria-hidden="true">
        <path d={up ? 'M4.5 0 9 8H0z' : 'M4.5 8 0 0h9z'} />
      </svg>
      <span aria-hidden="true">{Math.abs(value)}%</span>
      <span className="sr">
        {what} {up ? 'up' : 'down'} {Math.abs(value)}% on the same days last month
      </span>
    </span>
  );
}

export function BudgetTag({ row }: { row: BudgetRow }) {
  const { money } = useApp();
  if (row.status === 'over') return <span className="s-pill s-pill-bad">Over by {money(-row.leftCents)}</span>;
  return <span className="s-pill s-pill-warn">Close, {money(row.leftCents)} left</span>;
}

export function TxRow({ t, onEdit }: { t: Transaction; onEdit?: () => void }) {
  const { today, category, account, exact } = useApp();
  const body = (
    <>
      <CategoryTile id={t.categoryId} />
      <span className="min-w-0">
        <span className="name">{t.merchant}</span>
        <span className="meta">
          {friendlyDate(t.date, today)}
          {' · '}
          {category(t.categoryId)}
          {onEdit ? <span className="hidden sm:inline">{` · ${account(t.accountId)}${t.note ? ` · ${t.note}` : ''}`}</span> : null}
        </span>
      </span>
      <span className={`amt ${t.type === 'income' ? 'in' : ''}`}>
        {t.type === 'income' ? '+' : '−'}
        {exact(t.amountCents)}
      </span>
    </>
  );
  if (!onEdit) return <div className="tx">{body}</div>;
  return (
    <button type="button" className="tx tx-edit" onClick={onEdit} title="Edit">
      {body}
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m6 3 5 5-5 5" />
      </svg>
      <span className="sr">Edit</span>
    </button>
  );
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty">
      <b>{title}</b>
      {children}
    </div>
  );
}

/** A native dialog, so focus, Escape and the backdrop all behave as expected. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-label={title}
      onClose={onClose}
      onMouseDown={(e) => {
        if (e.target !== ref.current) return;
        const box = ref.current.getBoundingClientRect();
        const outside = e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
        if (outside) ref.current.close();
      }}
    >
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

/** A section on an inner page, with the same rounded, softly tinted look as a board card. */
export function Panel({ id, title, sub, extra, tone = '', children }: { id: string; title: ReactNode; sub?: ReactNode; extra?: ReactNode; tone?: string; children: ReactNode }) {
  return (
    <section className={`card ${tone}`} aria-labelledby={id}>
      <div className="card-in">
        <div className="card-head">
          <div>
            <h2 id={id}>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          {extra}
        </div>
        {children}
      </div>
    </section>
  );
}
