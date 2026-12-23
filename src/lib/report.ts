import { jsPDF } from 'jspdf';
import type { AppState } from '../types';
import { budgetRows, matchRecurring, safeToSpend, whereMoneyWent } from './budget';
import { inPeriod, periodLabel, shortDate } from './dates';
import { formatMoney } from './money';

/** A monthly report as a PDF: the answer, budgets, bills, spending and every transaction. */
export function buildReport(state: AppState, today: string) {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const left = 54;
  const right = doc.internal.pageSize.getWidth() - 54;
  const bottom = doc.internal.pageSize.getHeight() - 60;
  let y = 64;

  // The built-in PDF fonts only cover Western European characters.
  const plain = (text: string) =>
    text.replace(/−/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
  const money = (cents: number) => plain(formatMoney(cents, state.settings.currency));
  const category = (id: string) => state.categories.find((c) => c.id === id)?.name ?? 'Other';

  const room = (needed: number) => {
    if (y + needed <= bottom) return;
    doc.addPage();
    y = 64;
  };
  const fit = (text: string, width: number) => {
    let out = plain(text);
    if (doc.getTextWidth(out) <= width) return out;
    while (out && doc.getTextWidth(`${out}...`) > width) out = out.slice(0, -1);
    return `${out}...`;
  };
  const heading = (text: string) => {
    room(60);
    y += 14;
    doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(180, 83, 9).text(text, left, y);
    y += 8;
    doc.setDrawColor(225, 217, 205).line(left, y, right, y);
    y += 17;
  };
  /** Columns are [x position, alignment, width]. */
  type Column = [number, 'left' | 'right', number];
  const line = (cells: string[], columns: Column[], bold = false) => {
    room(18);
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(10.5).setTextColor(31, 27, 22);
    cells.forEach((cell, i) => {
      const [x, align, width] = columns[i];
      doc.text(fit(cell, width), x, y, { align });
    });
    y += 17;
  };

  const safe = safeToSpend(state, today);
  const two: Column[] = [[left, 'left', 300], [right, 'right', 120]];

  doc.setFont('helvetica', 'bold').setFontSize(22).setTextColor(31, 27, 22).text('Monthly Budget Report', left, y);
  y += 18;
  doc.setFont('helvetica', 'normal').setFontSize(10.5).setTextColor(95, 88, 76);
  const sample = state.transactions.some((t) => t.id.startsWith('sample_')) ? '. Sample data' : '';
  doc.text(`${periodLabel(safe.period)}, as of ${shortDate(today)}, ${today.slice(0, 4)}${sample}`, left, y);
  y += 12;

  heading('Safe to Spend');
  line(['Income', money(safe.incomeCents)], two);
  line(['Minus bills', money(-safe.billsCents)], two);
  line(['Minus spent', money(-safe.spentCents)], two);
  line(['Minus savings', money(-safe.savingsCents)], two);
  line(['Safe to spend', money(safe.safeCents)], two, true);

  const budgets = budgetRows(state, safe.period);
  if (budgets.length) {
    heading('Budgets');
    const cols: Column[] = [[left, 'left', 170], [310, 'right', 80], [400, 'right', 80], [450, 'right', 45], [right, 'right', 90]];
    line(['Category', 'Spent', 'Budget', 'Used', 'Status'], cols, true);
    for (const b of budgets) {
      const status = b.status === 'over' ? 'Over' : b.status === 'close' ? 'Close' : 'On track';
      line([category(b.categoryId), money(b.spentCents), money(b.budgetCents), `${b.percent}%`, status], cols);
    }
  }

  const bills = matchRecurring(state, safe.period).rows.filter((r) => r.item.type === 'expense');
  if (bills.length) {
    heading('Bills');
    const cols: Column[] = [[left, 'left', 200], [290, 'left', 150], [right, 'right', 90]];
    for (const b of bills)
      line([b.item.name, b.paid ? `Paid ${shortDate(b.paidDate!)}` : `Due ${shortDate(b.dueDate)}`, money(b.amountCents)], cols);
  }

  const went = whereMoneyWent(state, today);
  if (went.rows.length) {
    heading('Everyday Spending');
    const cols: Column[] = [[left, 'left', 200], [370, 'right', 60], [right, 'right', 90]];
    for (const r of went.rows) line([category(r.categoryId), `${r.share}%`, money(r.spentCents)], cols);
    line(['Total', '', money(went.totalCents)], cols, true);
  }

  const txs = state.transactions
    .filter((t) => inPeriod(t.date, safe.period))
    .sort((a, b) => b.date.localeCompare(a.date));
  if (txs.length) {
    heading('Transactions');
    const cols: Column[] = [[left, 'left', 50], [left + 60, 'left', 200], [330, 'left', 120], [right, 'right', 90]];
    for (const t of txs)
      line([shortDate(t.date), t.merchant, category(t.categoryId), money(t.type === 'income' ? t.amountCents : -t.amountCents)], cols);
  }

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p).setFont('helvetica', 'normal').setFontSize(9).setTextColor(117, 109, 96);
    doc.text('BudgetBoard by Derrick Nguyen', left, bottom + 28);
    doc.text(`Page ${p} of ${pages}`, right, bottom + 28, { align: 'right' });
  }
  return doc;
}
