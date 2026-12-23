import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { FocusContext, type Tip } from '../lib/focus';

function place(text: string, at: DOMRect): Tip {
  const below = at.top < 130;
  const half = Math.min(150, window.innerWidth / 2 - 8);
  const x = Math.max(half + 8, Math.min(window.innerWidth - half - 8, at.left + at.width / 2));
  return { text, x, y: below ? at.bottom + 8 : at.top - 8, below };
}

export function FocusProvider({ children }: { children: ReactNode }) {
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [tip, setTip] = useState<Tip | null>(null);

  const point = useCallback((key: string | null, text?: string, at?: DOMRect) => {
    setHover(key);
    setTip(key && text && at ? place(text, at) : null);
  }, []);
  const pin = useCallback((key: string, text?: string, at?: DOMRect) => {
    setPinned((was) => {
      const off = was === key;
      setTip(!off && text && at ? place(text, at) : null);
      if (off) setHover(null);
      return off ? null : key;
    });
  }, []);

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

  const tools = useMemo(() => ({ active: hover ?? pinned, pinned, point, pin }), [hover, pinned, point, pin]);
  return (
    <FocusContext.Provider value={tools}>
      {children}
      {tip && (
        <div className={`tip ${tip.below ? 'below' : ''}`} role="tooltip" style={{ left: tip.x, top: tip.y }}>
          {tip.text}
        </div>
      )}
    </FocusContext.Provider>
  );
}
