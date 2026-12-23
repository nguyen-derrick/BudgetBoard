import { Trash2 } from 'lucide-react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useApp } from '../lib/app-context';
import { COLOURS, ICONS, type Look } from '../lib/look';

/** Name, colour and icon in one small panel, for a category or a goal. */
export function LookEditor({ id, name, look, onChange, onDelete, onDone, children }: {
  id: string;
  name: string;
  look: Look;
  onChange: (change: { name?: string; colour?: string; icon?: string }, message: string) => void;
  onDelete?: () => void;
  onDone: () => void;
  children?: ReactNode;
}) {
  const { dark } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    input.current?.focus({ preventScroll: true });
    input.current?.select();
    // Clicking anywhere else closes it. The row's own button already does.
    const away = (e: PointerEvent) => {
      const at = e.target as HTMLElement;
      if (!input.current?.closest('li')?.contains(at) && !at.closest('.toast')) done.current();
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, []);
  const rename = () => {
    const text = input.current?.value.trim();
    if (text && text !== name) onChange({ name: text }, `Renamed to ${text}`);
    else if (input.current) input.current.value = name;
  };

  return (
    <div className="cat-edit">
      <label className="field">
        Name
        <input ref={input} className="input" defaultValue={name} maxLength={30} onBlur={rename} onKeyDown={(e) => { if (e.key === 'Enter') { rename(); onDone(); } if (e.key === 'Escape') onDone(); }} />
      </label>
      {children}
      <fieldset className="field">
        <legend>Colour</legend>
        <div className="swatches">
          {Object.entries(COLOURS).map(([c, hex]) => (
            <label key={c} className="swatch" title={c} style={{ '--sw': hex[dark ? 1 : 0] } as CSSProperties}>
              <input type="radio" name={`colour-${id}`} aria-label={c} checked={look.colourName === c} onChange={() => onChange({ colour: c }, `${name} is now ${c.toLowerCase()}`)} />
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
              <input type="radio" name={`icon-${id}`} aria-label={n} checked={look.iconName === n} onChange={() => onChange({ icon: n }, `${name} icon changed`)} />
              <span aria-hidden="true"><Icon size={20} /></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="cat-edit-end">
        {onDelete && (
          <button type="button" className="s-btn danger" onClick={() => { onDone(); onDelete(); }}>
            <Trash2 size={17} aria-hidden="true" /> Delete
          </button>
        )}
        <button type="button" className="s-btn" onClick={onDone}>Done</button>
      </div>
    </div>
  );
}
