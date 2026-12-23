import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { newId, useApp } from '../lib/app-context';
import { importCSV, matchRule } from '../lib/csv';
import { dayOfMonth, isRealDate } from '../lib/dates';
import { parseMoneyToCents } from '../lib/money';
import { buildEmpty } from '../lib/sample';
import type { Goal, Recurring, Transaction, TxType } from '../types';
import { Modal } from './bits';

type Props = { id?: string; onClose: () => void };

const asText = (cents?: number) => (cents === undefined ? '' : (cents / 100).toFixed(cents % 100 ? 2 : 0));

function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`field ${wide ? 'wide' : ''}`}>
      {label}
      {children}
    </label>
  );
}

function FormEnd({ onClose, onDelete, save }: { onClose: () => void; onDelete?: () => void; save: string }) {
  return (
    <div className="form-end">
      {onDelete && (
        <button type="button" className="s-btn danger far" onClick={onDelete}>
          Delete
        </button>
      )}
      <button type="button" className="s-btn" onClick={onClose}>
        Cancel
      </button>
      <button type="submit" className="s-btn s-btn-main">
        {save}
      </button>
    </div>
  );
}

function CategorySelect({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const { state } = useApp();
  return (
    <select className="input" value={disabled ? 'cat_income' : value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      {state.categories
        .filter((c) => disabled || c.id !== 'cat_income')
        .map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
    </select>
  );
}

function AccountSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { state } = useApp();
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {state.accounts.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </select>
  );
}

function TypeSelect({ value, onChange, income }: { value: TxType; onChange: (v: TxType) => void; income: string }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value as TxType)}>
      <option value="expense">{income === 'Regular Pay' ? 'Bill' : 'Spending'}</option>
      <option value="income">{income}</option>
    </select>
  );
}

const firstAccount = (accounts: { id: string }[], want: string) => accounts.find((a) => a.id === want)?.id ?? accounts[0]?.id ?? '';

export function TransactionDialog({ id, onClose }: Props) {
  const { state, today, edit, say } = useApp();
  const was = state.transactions.find((t) => t.id === id);
  const [date, setDate] = useState(was?.date ?? today);
  const [merchant, setMerchant] = useState(was?.merchant ?? '');
  const [amount, setAmount] = useState(asText(was?.amountCents));
  const [type, setType] = useState<TxType>(was?.type ?? 'expense');
  const [picked, setPicked] = useState<string | null>(was && was.type === 'expense' ? was.categoryId : null);
  const [accountId, setAccountId] = useState(was?.accountId ?? firstAccount(state.accounts, 'acc_cc'));
  const [note, setNote] = useState(was?.note ?? '');
  const [error, setError] = useState('');

  // The sorting rules suggest a category until the visitor picks one.
  const suggested = state.settings.smartCategorize ? matchRule(merchant, state.rules, 'cat_other') : 'cat_other';
  const categoryId = picked ?? suggested;

  const save = (e: FormEvent) => {
    e.preventDefault();
    const amountCents = Math.abs(parseMoneyToCents(amount));
    if (!merchant.trim()) return setError('Add where the money went or came from.');
    if (!amountCents) return setError('Enter an amount above zero.');
    if (!isRealDate(date)) return setError('Pick a date.');
    const next: Transaction = {
      ...was,
      id: was?.id ?? newId('tx'),
      date,
      merchant: merchant.trim(),
      amountCents,
      type,
      categoryId: type === 'income' ? 'cat_income' : categoryId,
      accountId,
      note: note.trim() || undefined,
    };
    edit((s) => ({
      ...s,
      transactions: was ? s.transactions.map((t) => (t.id === was.id ? next : t)) : [next, ...s.transactions],
    }));
    say(was ? 'Transaction updated' : 'Transaction added');
    onClose();
  };

  const remove = () => {
    if (!was) return;
    edit((s) => ({ ...s, transactions: s.transactions.filter((t) => t.id !== was.id) }));
    say('Transaction deleted', () => edit((s) => ({ ...s, transactions: [was, ...s.transactions] })));
    onClose();
  };

  return (
    <Modal title={was ? 'Edit Transaction' : 'Add Transaction'} onClose={onClose}>
      <form onSubmit={save}>
        <p>Safe to Spend updates as soon as this is saved.</p>
        <div className="form-grid">
          <Field label="Name" wide>
            <input className="input" autoFocus value={merchant} onChange={(e) => setMerchant(e.target.value)} placeholder="Loblaws" />
          </Field>
          <Field label="Amount">
            <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="24.50" />
          </Field>
          <Field label="Date">
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Type">
            <TypeSelect value={type} onChange={setType} income="Income" />
          </Field>
          <Field label="Category">
            <CategorySelect value={categoryId} onChange={setPicked} disabled={type === 'income'} />
          </Field>
          <Field label="Account">
            <AccountSelect value={accountId} onChange={setAccountId} />
          </Field>
          <Field label="Note (Optional)">
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <FormEnd onClose={onClose} onDelete={was ? remove : undefined} save={was ? 'Save Changes' : 'Add Transaction'} />
      </form>
    </Modal>
  );
}

export function RecurringDialog({ id, onClose }: Props) {
  const { state, today, edit, say } = useApp();
  const was = state.recurring.find((r) => r.id === id);
  const [name, setName] = useState(was?.name ?? '');
  const [amount, setAmount] = useState(asText(was?.amountCents));
  const [type, setType] = useState<TxType>(was?.type ?? 'expense');
  const [categoryId, setCategoryId] = useState(was && was.type === 'expense' ? was.categoryId : 'cat_other');
  const [accountId, setAccountId] = useState(was?.accountId ?? firstAccount(state.accounts, 'acc_cheq'));
  const [dueDay, setDueDay] = useState(String(was?.dueDay ?? dayOfMonth(today)));
  const [error, setError] = useState('');

  const save = (e: FormEvent) => {
    e.preventDefault();
    const amountCents = Math.abs(parseMoneyToCents(amount));
    if (!name.trim()) return setError('Add a name.');
    if (!amountCents) return setError('Enter an amount above zero.');
    const next: Recurring = {
      id: was?.id ?? newId('rec'),
      name: name.trim(),
      amountCents,
      type,
      categoryId: type === 'income' ? 'cat_income' : categoryId,
      accountId,
      dueDay: Number(dueDay),
    };
    edit((s) => ({ ...s, recurring: was ? s.recurring.map((r) => (r.id === was.id ? next : r)) : [...s.recurring, next] }));
    say(was ? `${next.name} updated` : `${next.name} added`);
    onClose();
  };

  const remove = () => {
    if (!was) return;
    edit((s) => ({ ...s, recurring: s.recurring.filter((r) => r.id !== was.id) }));
    say(`${was.name} deleted`, () => edit((s) => ({ ...s, recurring: [...s.recurring, was] })));
    onClose();
  };

  return (
    <Modal title={was ? `Edit ${was.name}` : 'Add Bill or Pay'} onClose={onClose}>
      <form onSubmit={save}>
        <p>It is counted every month, and only once when the payment shows up.</p>
        <div className="form-grid">
          <Field label="Name">
            <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Rent" />
          </Field>
          <Field label="Type">
            <TypeSelect value={type} onChange={setType} income="Regular Pay" />
          </Field>
          <Field label="Monthly Amount">
            <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1650" />
          </Field>
          <Field label="Day of the Month">
            <select className="input" value={dueDay} onChange={(e) => setDueDay(e.target.value)}>
              {Array.from({ length: 31 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i === 30 ? '31 (or last day)' : i + 1}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Category">
            <CategorySelect value={categoryId} onChange={setCategoryId} disabled={type === 'income'} />
          </Field>
          <Field label="Account">
            <AccountSelect value={accountId} onChange={setAccountId} />
          </Field>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <FormEnd onClose={onClose} onDelete={was ? remove : undefined} save={was ? 'Save Changes' : 'Add'} />
      </form>
    </Modal>
  );
}

export function GoalDialog({ id, onClose }: Props) {
  const { state, edit, say } = useApp();
  const was = state.goals.find((g) => g.id === id);
  const [name, setName] = useState(was?.name ?? '');
  const [target, setTarget] = useState(asText(was?.targetCents));
  const [saved, setSaved] = useState(asText(was?.savedCents));
  const [monthly, setMonthly] = useState(asText(was?.monthlyCents));
  const [error, setError] = useState('');

  const save = (e: FormEvent) => {
    e.preventDefault();
    const cents = (v: string) => Math.max(0, parseMoneyToCents(v));
    if (!name.trim()) return setError('Add a name.');
    if (!cents(target)) return setError('Enter a goal above zero.');
    const next: Goal = {
      id: was?.id ?? newId('goal'),
      name: name.trim(),
      targetCents: cents(target),
      savedCents: cents(saved),
      monthlyCents: cents(monthly),
    };
    edit((s) => ({ ...s, goals: was ? s.goals.map((g) => (g.id === was.id ? next : g)) : [...s.goals, next] }));
    say(was ? `${next.name} updated` : `${next.name} added`);
    onClose();
  };

  const remove = () => {
    if (!was) return;
    edit((s) => ({ ...s, goals: s.goals.filter((g) => g.id !== was.id) }));
    say(`${was.name} deleted`, () => edit((s) => ({ ...s, goals: [...s.goals, was] })));
    onClose();
  };

  const amount = (label: string, value: string, set: (v: string) => void, placeholder: string) => (
    <Field label={label}>
      <input className="input" inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} placeholder={placeholder} />
    </Field>
  );

  return (
    <Modal title={was ? `Edit ${was.name}` : 'Add Savings Goal'} onClose={onClose}>
      <form onSubmit={save}>
        <p>The monthly amount is set aside before anything counts as safe to spend.</p>
        <div className="form-grid">
          <Field label="Name">
            <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Trip to Japan" />
          </Field>
          {amount('Goal', target, setTarget, '3000')}
          {amount('Saved So Far', saved, setSaved, '0')}
          {amount('Set Aside Each Month', monthly, setMonthly, '250')}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <FormEnd onClose={onClose} onDelete={was ? remove : undefined} save={was ? 'Save Changes' : 'Add Goal'} />
      </form>
    </Modal>
  );
}

export function ImportDialog({ onClose }: Props) {
  const { state, today, edit, say } = useApp();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);

  const run = (e: FormEvent) => {
    e.preventDefault();
    const result = importCSV(text, state, () => newId('tx'));
    if (result.error) return setError(result.error);
    const added = result.transactions;
    const ids = new Set(added.map((t) => t.id));
    edit((s) => ({ ...s, transactions: [...added, ...s.transactions] }));
    say(
      `${added.length} added${result.skipped ? `, ${result.skipped} skipped` : ''}`,
      () => edit((s) => ({ ...s, transactions: s.transactions.filter((t) => !ids.has(t.id)) })),
    );
    onClose();
  };

  return (
    <Modal title="Import CSV" onClose={onClose}>
      <form onSubmit={run}>
        <p>
          The first row needs date, merchant and amount. Type, category, account and note are optional. Dates look like {today}.
        </p>
        <div className="mb-3 flex flex-wrap gap-2">
          <button type="button" className="s-btn" onClick={() => file.current?.click()}>
            Choose File
          </button>
          <button
            type="button"
            className="s-btn"
            onClick={() =>
              setText(
                [
                  'date,merchant,amount,type,category,account,note',
                  `${today},Coffee,4.50,expense,Eating Out,Credit Card,Latte`,
                  `${today},Freelance Work,300.00,income,Income,Chequing,`,
                ].join('\n'),
              )
            }
          >
            Fill In an Example
          </button>
          <input
            ref={file}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            aria-label="CSV file"
            onChange={async (e) => {
              const chosen = e.target.files?.[0];
              if (chosen) setText(await chosen.text());
              e.target.value = '';
            }}
          />
        </div>
        <Field label="CSV Text">
          <textarea className="input" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="date,merchant,amount" />
        </Field>
        {error && <p className="error" role="alert">{error}</p>}
        <FormEnd onClose={onClose} save="Import" />
      </form>
    </Modal>
  );
}

export function FreshDialog({ onClose }: Props) {
  const { state, replace, say } = useApp();
  return (
    <Modal title="Start With a Blank Budget?" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const before = state;
          replace(buildEmpty(state));
          say('Ready for new numbers', () => replace(before));
          onClose();
        }}
      >
        <p>This clears every transaction, bill and goal in this browser. Categories, budgets and accounts stay, ready to edit.</p>
        <FormEnd onClose={onClose} save="Clear and Start" />
      </form>
    </Modal>
  );
}
