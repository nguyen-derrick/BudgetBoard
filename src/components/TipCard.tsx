import type { ReactNode } from 'react';

export type TipRow = [label: string, value: ReactNode, colour?: string];

/** The exact numbers behind one item, as a small table. */
export function TipCard({ title, rows }: { title: string; rows: (TipRow | false | null | undefined | '')[] }) {
  return (
    <span className="tip-card">
      <b>{title}</b>
      {rows.filter((r): r is TipRow => Boolean(r)).map(([label, value, colour]) => (
        <span key={label}>
          <span>
            {colour && <i style={{ background: colour }} />}
            {label}
          </span>
          <span>{value}</span>
        </span>
      ))}
    </span>
  );
}
