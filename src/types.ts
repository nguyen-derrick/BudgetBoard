export type Currency = 'CAD' | 'USD';
export type TxType = 'expense' | 'income';

export type Transaction = {
  id: string;
  date: string; // yyyy-mm-dd
  merchant: string;
  amountCents: number; // always positive; `type` gives the direction
  type: TxType;
  categoryId: string;
  accountId: string;
  note?: string;
  recurringId?: string; // set when this pays a bill or is a regular paycheque
};

export type Category = {
  id: string;
  name: string;
  emoji?: string; // kept so older saved data still loads; no longer displayed
  monthlyBudgetCents?: number;
  colour?: string; // a name from lib/look.ts; without one the default is used
  icon?: string;
};

export type Account = { id: string; name: string; type: 'chequing' | 'credit' | 'savings' };

export type Rule = { id: string; contains: string; categoryId: string };

/** Something that repeats every month: a bill, or regular pay. */
export type Recurring = {
  id: string;
  name: string;
  amountCents: number;
  type: TxType;
  categoryId: string;
  accountId: string;
  dueDay: number; // 1 to 31; short months use their last day
};

export type Goal = {
  id: string;
  name: string;
  targetCents: number;
  savedCents: number;
  monthlyCents: number; // set aside each month
  colour?: string;
  icon?: string;
};

export type Settings = {
  currency: Currency;
  hideCents: boolean;
  smartCategorize: boolean;
  monthStartDay: number; // 1 to 28
};

export type AppState = {
  version: 1;
  categories: Category[];
  accounts: Account[];
  rules: Rule[];
  transactions: Transaction[];
  recurring: Recurring[];
  goals: Goal[];
  settings: Settings;
  /** The day the sample was built. Removed as soon as anything in it is edited. */
  sampleDate?: string;
};
