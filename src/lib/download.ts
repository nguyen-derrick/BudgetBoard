import type { AppState } from '../types';
import { toCSV } from './csv';

export function downloadCSV(state: AppState, today: string) {
  // The leading mark tells Excel the file is UTF-8, so accents survive.
  const url = URL.createObjectURL(new Blob(['\uFEFF', toCSV(state)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `budgetboard-transactions-${today}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The PDF code is large, so it is only fetched when someone asks for a report. */
export async function downloadPDF(state: AppState, today: string) {
  const { buildReport } = await import('./report');
  buildReport(state, today).save(`budgetboard-report-${today}.pdf`);
}
