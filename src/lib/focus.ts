import { createContext, useContext, type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';

/* Pointing at one thing lights up everything connected to it. Each element has
   keys such as "cat:cat_gro", "bills" or "day:2026-12-16". The first key is
   what it stands for; it lights up when any of its keys is the active one. */

export type Tip = { body: ReactNode; at: DOMRect };

export type FocusTools = {
  active: string | null;
  pinned: string | null;
  point: (key: string | null, tip?: ReactNode, at?: DOMRect) => void;
  pin: (key: string, tip?: ReactNode, at?: DOMRect) => void;
  /** A tip on its own, without lighting anything up. */
  hint: (tip: ReactNode, at?: DOMRect) => void;
};

export const FocusContext = createContext<FocusTools>({ active: null, pinned: null, point: () => {}, pin: () => {}, hint: () => {} });

const CONTROLS = 'button, input, a, select, textarea, [role="slider"]';

export function useLinks() {
  const { active, pinned, point, pin } = useContext(FocusContext);
  const mark = (keys: string[]) => (active === null ? '' : keys.includes(active) ? 'lit' : 'dim');
  /** Spread onto an element to link it. `tip` holds the exact numbers. */
  const link = (keys: string[], tip?: ReactNode) => ({
    'data-link': keys[0],
    onPointerEnter: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && !e.buttons) point(keys[0], tip, e.currentTarget.getBoundingClientRect());
    },
    onPointerLeave: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse') point(null);
    },
    onFocus: (e: FocusEvent<HTMLElement>) => {
      if (e.target.matches('[data-pin]:focus-visible')) point(keys[0], tip, e.currentTarget.getBoundingClientRect());
    },
    onBlur: () => point(null),
    onClick: (e: MouseEvent<HTMLElement>) => {
      const control = (e.target as HTMLElement).closest(CONTROLS);
      if (control && control !== e.currentTarget && !control.matches('[data-pin]')) return;
      pin(keys[0], tip, e.currentTarget.getBoundingClientRect());
    },
  });
  return { active, pinned, mark, link, point, pin };
}
