import { useLayoutEffect, useRef, useState, type CSSProperties, type ComponentType, type PointerEvent } from 'react';
import { Bills } from '../cards/Bills';
import { Flow } from '../cards/Flow';
import { Goals } from '../cards/Goals';
import { Month } from '../cards/Month';
import { Note } from '../cards/Note';
import { Recent } from '../cards/Recent';
import { Safe } from '../cards/Safe';
import { Spending } from '../cards/Spending';
import { useApp } from '../lib/app-context';
import { CARDS, moveCard, packRows, type CardId } from '../lib/board';
import { LiftContext } from './Card';

const VIEWS: Record<CardId, ComponentType> = { safe: Safe, month: Month, spending: Spending, goals: Goals, bills: Bills, recent: Recent, flow: Flow, note: Note };

type Drop = { id: CardId; after: boolean; across: boolean };

export function BoardGrid() {
  const { board, arrange } = useApp();
  const grid = useRef<HTMLDivElement>(null);
  const [lifted, setLifted] = useState<CardId | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const spans = packRows(board.cards);
  const places = useRef(new Map<string, { x: number; y: number }>());
  const order = board.cards.map((c) => `${c.id}${c.wide}`).join();
  const lastOrder = useRef(order);

  // Cards glide to their new places when the arrangement changes.
  useLayoutEffect(() => {
    const now = new Map<string, { x: number; y: number }>();
    const moved = lastOrder.current !== order;
    lastOrder.current = order;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    grid.current?.querySelectorAll<HTMLElement>('[data-card]').forEach((el) => {
      const id = el.dataset.card!;
      const at = { x: el.offsetLeft, y: el.offsetTop };
      const was = places.current.get(id);
      if (moved && !still && was && (was.x !== at.x || was.y !== at.y))
        el.animate([{ transform: `translate(${was.x - at.x}px, ${was.y - at.y}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
      now.set(id, at);
    });
    places.current = now;
  });

  const start = (e: PointerEvent<HTMLElement>, id: CardId) => {
    const handle = e.currentTarget;
    const card = handle.closest<HTMLElement>('[data-card]');
    if (!card || !grid.current) return false;
    const pointer = e.pointerId;
    const from = { x: e.pageX, y: e.pageY };
    let at = { x: e.clientX, y: e.clientY };
    let on = false;
    let target: Drop | null = null;
    let frame = 0;
    // The header stays on top, so the usable screen starts below it.
    const top = document.querySelector('.s-head')?.getBoundingClientRect().bottom ?? 0;
    handle.setPointerCapture(pointer);

    const follow = () => {
      const dx = at.x + window.scrollX - from.x;
      const dy = at.y + window.scrollY - from.y;
      card.style.transform = `translate(${dx}px, ${dy}px) scale(.55)`;
      const over = document.elementFromPoint(at.x, Math.max(at.y, top + 4))?.closest<HTMLElement>('[data-card]');
      if (!over || over === card) return;
      const box = over.getBoundingClientRect();
      const across = box.width > grid.current!.clientWidth * 0.9;
      // Full-width cards make room in the direction of the drag. Side by side, the nearer half decides.
      const later = Boolean(card.compareDocumentPosition(over) & Node.DOCUMENT_POSITION_FOLLOWING);
      const after = across ? later : at.x > box.left + box.width / 2;
      const next = { id: over.dataset.card as CardId, after, across };
      if (target?.id !== next.id || target.after !== after) {
        target = next;
        setDrop(next);
      }
    };
    // Near the top or bottom edge the page scrolls along.
    const scroll = () => {
      const edge = 80;
      const by = at.y < top + edge ? Math.max(-15, (at.y - top - edge) / 6) : at.y > window.innerHeight - edge ? (at.y - window.innerHeight + edge) / 6 : 0;
      if (by) {
        window.scrollBy(0, by);
        follow();
      }
      frame = requestAnimationFrame(scroll);
    };
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointer) return;
      at = { x: ev.clientX, y: ev.clientY };
      if (!on) {
        if (Math.hypot(ev.pageX - from.x, ev.pageY - from.y) < 7) return;
        on = true;
        handle.dataset.lifted = 'yes';
        const box = card.getBoundingClientRect();
        card.style.transformOrigin = `${ev.clientX - box.left}px ${ev.clientY - box.top}px`;
        setLifted(id);
        frame = requestAnimationFrame(scroll);
      }
      follow();
    };
    const end = (save: boolean) => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', cancel);
      document.removeEventListener('keydown', key, true);
      card.style.transform = '';
      card.style.transformOrigin = '';
      setLifted(null);
      setDrop(null);
      // Left for a moment so the click that follows a drag is ignored.
      setTimeout(() => delete handle.dataset.lifted, 0);
      if (!save || !on || !target) return;
      const goal = target;
      arrange((b) => {
        const rest = b.cards.filter((c) => c.id !== id);
        const to = rest.findIndex((c) => c.id === goal.id) + (goal.after ? 1 : 0);
        return { ...b, cards: moveCard(b.cards, id, to) };
      }, `${CARDS[id]} moved`);
    };
    const up = () => end(true);
    const cancel = () => end(false);
    const key = (ev: globalThis.KeyboardEvent) => {
      if (ev.key === 'Escape') end(false);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', cancel);
    document.addEventListener('keydown', key, true);
    return true;
  };

  return (
    <LiftContext.Provider value={start}>
      <div className={`board ${lifted ? 'moving' : ''}`} ref={grid}>
        {board.cards.map((c, i) => {
          const View = VIEWS[c.id];
          const mark = drop?.id === c.id && lifted !== c.id ? `drop ${drop.after ? 'after' : 'before'} ${drop.across ? 'across' : ''}` : '';
          return (
            <section
              key={c.id}
              data-card={c.id}
              className={`card card-${c.id} ${lifted === c.id ? 'lifted' : ''} ${mark}`}
              style={{ '--span': spans[i] } as CSSProperties}
              aria-labelledby={`card-${c.id}`}
            >
              <div className="card-in">
                <View />
              </div>
            </section>
          );
        })}
      </div>
    </LiftContext.Provider>
  );
}
