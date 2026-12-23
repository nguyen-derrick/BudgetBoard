import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

type Options = {
  label: string;
  value: number;
  text: string; // the value in words
  max: number;
  step: number; // for the keyboard
  /** How much one pixel is worth. Negative when dragging left should add. */
  perPixel: () => number;
  onStart?: () => void;
  onPreview: (value: number | null) => void;
  onCommit: (value: number) => void;
};

const NICE = [100, 500, 1000, 2500, 5000, 10000];

/** Lands drags on round amounts that match how far a pixel moves. */
export function snapFor(centsPerPixel: number) {
  const size = Math.abs(centsPerPixel);
  return NICE.find((n) => n >= size) ?? NICE[NICE.length - 1];
}

/** Props for a handle that slides a money amount by mouse, touch or arrow keys. */
export function useSlide(options: Options) {
  const { label, value, text, max, step } = options;
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; from: number; per: number; to: number } | null>(null);
  const latest = useRef(options);
  latest.current = options;

  const stop = (save: boolean) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setDragging(false);
    latest.current.onPreview(null);
    if (save && d.to !== d.from) latest.current.onCommit(d.to);
  };
  const cancel = useRef(stop);
  cancel.current = stop;

  useEffect(() => {
    if (!dragging) return;
    const key = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && cancel.current(false);
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [dragging]);

  const handle = {
    role: 'slider' as const,
    tabIndex: 0,
    'aria-label': label,
    'aria-valuemin': 0,
    'aria-valuemax': Math.round(max / 100),
    'aria-valuenow': Math.round(value / 100),
    'aria-valuetext': text,
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      latest.current.onStart?.();
      drag.current = { x: e.clientX, from: value, per: latest.current.perPixel(), to: value };
      setDragging(true);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (!d) return;
      const moved = e.clientX - d.x;
      const snap = snapFor(d.per);
      const raw = d.from + moved * d.per;
      const to = Math.abs(moved) < 3 ? d.from : Math.max(0, Math.min(max, Math.round(raw / snap) * snap));
      if (to === d.to) return;
      d.to = to;
      latest.current.onPreview(to);
    },
    onPointerUp: () => stop(true),
    onPointerCancel: () => stop(false),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!way) return;
      e.preventDefault();
      const size = e.shiftKey ? step * 5 : step;
      const to = Math.max(0, Math.min(max, value + way * size));
      if (to !== value) latest.current.onCommit(to);
    },
  };
  return { handle, dragging };
}
