import { Pencil } from 'lucide-react';
import { useRef, useState } from 'react';
import { parseMoneyToCents } from '../lib/money';

type Props = {
  /** What is being changed, for screen readers, e.g. "Groceries limit". */
  label: string;
  /** What shows when it is not being edited. */
  children: string;
  className?: string;
} & (
  | { kind?: 'money'; value: number; onSave: (cents: number) => void }
  | { kind: 'text'; value: string; onSave: (text: string) => void }
);

/** A value that is edited where it sits. Enter or leaving saves, Escape cancels. */
export function Editable(props: Props) {
  const { label, children, className = '' } = props;
  const [draft, setDraft] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const done = useRef(false);

  const start = () => {
    done.current = false;
    if (props.kind === 'text') setDraft(props.value);
    else setDraft(props.value ? (props.value / 100).toFixed(props.value % 100 ? 2 : 0) : '');
  };
  const finish = (save: boolean, refocus: boolean) => {
    if (done.current || draft === null) return;
    done.current = true;
    setDraft(null);
    if (refocus) requestAnimationFrame(() => button.current?.focus());
    if (!save) return;
    if (props.kind === 'text') {
      const text = draft.trim();
      if (text && text !== props.value) props.onSave(text);
    } else {
      const usable = draft.trim() === '' || /\d/.test(draft);
      const cents = Math.max(0, parseMoneyToCents(draft));
      if (usable && cents !== props.value) props.onSave(cents);
    }
  };

  if (draft === null)
    return (
      <button ref={button} type="button" className={`ed ${className}`} onClick={start} aria-label={`${label}, ${children}. Edit`}>
        <span>{children}</span>
        <Pencil aria-hidden="true" />
      </button>
    );
  return (
    <input
      className={`ed-in ${props.kind === 'text' ? 'text' : ''} ${className}`}
      style={{ width: `${Math.max(props.kind === 'text' ? 10 : 5, draft.length + 2)}ch` }}
      autoFocus
      onFocus={(e) => e.target.select()}
      aria-label={label}
      inputMode={props.kind === 'text' ? 'text' : 'decimal'}
      maxLength={40}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => finish(true, false)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(true, true);
        if (e.key === 'Escape') {
          e.stopPropagation();
          finish(false, true);
        }
      }}
    />
  );
}
