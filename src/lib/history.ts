/** The current value with its past. Changes with the same `run` close together count as one step. */
export function undoable<T>(start: T, now: () => number = Date.now, limit = 40) {
  let value = start;
  let past: T[] = [];
  let last: { run?: string; at: number } = { at: 0 };
  return {
    current: () => value,
    push(next: T, run?: string) {
      const at = now();
      const joined = run !== undefined && last.run === run && at - last.at < 1500 && past.length > 0;
      if (!joined) past = [...past.slice(1 - limit), value];
      value = next;
      last = { run, at };
      return joined;
    },
    /** Changes the value without adding a step. */
    replace(next: T) {
      value = next;
    },
    undo() {
      if (!past.length) return null;
      value = past[past.length - 1];
      past = past.slice(0, -1);
      last = { at: 0 };
      return value;
    },
  };
}
