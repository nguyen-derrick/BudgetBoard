import { ArrowDown, ArrowUp, EyeOff, GripVertical, StretchHorizontal } from 'lucide-react';
import { createContext, useContext, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { useApp } from '../lib/app-context';
import { CARDS, moveCard, type CardId } from '../lib/board';

export type Lift = { id: CardId; label: string; start: (e: PointerEvent<HTMLElement>, id: CardId) => boolean };
export const LiftContext = createContext<Lift['start']>(() => false);

/** The frame every card shares: a heading, and one handle that drags, or opens the options. */
export function Card({ id, title, sub, extra, children, className = '' }: {
  id: CardId;
  title: ReactNode;
  sub?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <>
      <header className={`card-top ${className}`}>
        <div className="card-title">
          <h2 id={`card-${id}`}>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {extra}
        <Handle id={id} />
      </header>
      {children}
    </>
  );
}

function Handle({ id }: { id: CardId }) {
  const { board, arrange } = useApp();
  const start = useContext(LiftContext);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const dragged = useRef(false);
  const name = CARDS[id];
  const at = board.cards.findIndex((c) => c.id === id);
  const card = board.cards[at];

  useEffect(() => {
    if (!open) return;
    const away = (e: globalThis.PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    box.current?.querySelector<HTMLElement>('.menu button:not(:disabled)')?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  const move = (to: number) => {
    if (to < 0 || to >= board.cards.length) return;
    arrange((b) => ({ ...b, cards: moveCard(b.cards, id, to) }), `${name} moved to place ${to + 1} of ${board.cards.length}`, `move-${id}`);
    requestAnimationFrame(() => button.current?.scrollIntoView({ block: 'nearest' }));
  };
  const keys = (e: KeyboardEvent) => {
    const way = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    if (!way || open) return;
    e.preventDefault();
    move(at + way);
  };

  return (
    <span className="grip-box" ref={box}>
      <button
        ref={button}
        type="button"
        className="grip"
        aria-label={`Arrange ${name}. Arrow keys move it, Enter opens options`}
        aria-expanded={open}
        title="Drag to move, click for options"
        onPointerDown={(e) => {
          dragged.current = false;
          if (e.button === 0 && !open) start(e, id);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.dataset.lifted) dragged.current = true;
        }}
        onClick={() => {
          if (!dragged.current) setOpen(!open);
          dragged.current = false;
        }}
        onKeyDown={keys}
      >
        <GripVertical size={20} aria-hidden="true" />
      </button>
      {open && (
        <span className="menu" role="group" aria-label={`${name} options`}>
          <button type="button" disabled={at === 0} onClick={() => move(at - 1)}>
            <ArrowUp size={17} aria-hidden="true" /> Move Up
          </button>
          <button type="button" disabled={at === board.cards.length - 1} onClick={() => move(at + 1)}>
            <ArrowDown size={17} aria-hidden="true" /> Move Down
          </button>
          <button
            type="button"
            className="only-wide"
            onClick={() => {
              setOpen(false);
              arrange(
                (b) => ({ ...b, cards: b.cards.map((c) => (c.id === id ? { ...c, wide: !c.wide } : c)) }),
                `${name} is now ${card.wide ? 'narrow' : 'wide'}`,
              );
            }}
          >
            <StretchHorizontal size={17} aria-hidden="true" /> {card?.wide ? 'Make Narrow' : 'Make Wide'}
          </button>
          {id !== 'safe' && (
            <button
              type="button"
              onClick={() => arrange((b) => ({ ...b, cards: b.cards.filter((c) => c.id !== id) }), `${name} hidden`)}
            >
              <EyeOff size={17} aria-hidden="true" /> Hide Card
            </button>
          )}
        </span>
      )}
    </span>
  );
}
