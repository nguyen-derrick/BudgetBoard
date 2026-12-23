import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FocusContext, type Tip } from '../lib/focus';

/** Sits above what it describes, or below when there is no room, and always stays on screen. */
function TipBox({ tip }: { tip: Tip }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const { width, height } = el.getBoundingClientRect();
    const { at } = tip;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, at.left + at.width / 2 - width / 2));
    const above = at.top - height - 8;
    const below = at.bottom + 8;
    const top = above >= 8 ? above : below + height <= window.innerHeight - 8 ? below : 8;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }, [tip]);
  return (
    <div className="tip" role="tooltip" ref={box}>
      {tip.body}
    </div>
  );
}

export function FocusProvider({ children }: { children: ReactNode }) {
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [tip, setTip] = useState<Tip | null>(null);

  const point = useCallback((key: string | null, body?: ReactNode, at?: DOMRect) => {
    setHover(key);
    setTip(key && body && at ? { body, at } : null);
  }, []);
  const pin = useCallback((key: string, body?: ReactNode, at?: DOMRect) => {
    setPinned((was) => {
      const off = was === key;
      setTip(!off && body && at ? { body, at } : null);
      if (off) setHover(null);
      return off ? null : key;
    });
  }, []);

  const hint = useCallback((body: ReactNode, at?: DOMRect) => setTip(body && at ? { body, at } : null), []);

  useEffect(() => {
    const clear = () => {
      setPinned(null);
      setTip(null);
    };
    const away = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-link], .toast, dialog')) clear();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') clear();
    };
    const hide = () => setTip(null);
    // Covers things that go away while the pointer is on them, such as a deleted goal.
    const stray = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && !(e.target as HTMLElement).closest?.('[data-link], .donut')) point(null);
    };
    document.addEventListener('pointermove', stray);
    document.addEventListener('click', away);
    document.addEventListener('keydown', key);
    window.addEventListener('scroll', hide, { passive: true });
    return () => {
      document.removeEventListener('pointermove', stray);
      document.removeEventListener('click', away);
      document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', hide);
    };
  }, [point]);

  const tools = useMemo(() => ({ active: hover ?? pinned, pinned, point, pin, hint }), [hover, pinned, point, pin, hint]);
  return (
    <FocusContext.Provider value={tools}>
      {children}
      {tip && <TipBox tip={tip} />}
    </FocusContext.Provider>
  );
}
