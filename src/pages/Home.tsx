import { Palette, Plus } from 'lucide-react';
import { useState } from 'react';
import { BoardGrid } from '../components/BoardGrid';
import { MakeItYours } from '../components/MakeItYours';
import { AboutTool, Intro } from '../components/shell';
import { useApp } from '../lib/app-context';

export function Home() {
  const { board, open } = useApp();
  const [yours, setYours] = useState(false);
  return (
    <>
      <Intro
        title={board.name.trim() || 'Know What’s Safe to Spend'}
        actions={
          <>
            <button type="button" className="s-btn s-btn-main" onClick={() => open({ kind: 'transaction' })}>
              <Plus size={18} aria-hidden="true" /> Add Transaction
            </button>
            <button type="button" className="s-btn" aria-expanded={yours} aria-controls="yours" onClick={() => setYours(!yours)}>
              <Palette size={17} aria-hidden="true" /> Make It Yours
            </button>
          </>
        }
      >
        A personal board for bills, spending and savings. It stays in the browser, with no account needed.
      </Intro>
      {yours && <MakeItYours onDone={() => setYours(false)} />}
      <BoardGrid />
      <AboutTool
        steps={[
          ['Track It', 'Add spending, or import a\u00a0bank\u00a0file.'],
          ['Plan It', 'Drag limits and savings to\u00a0fit.'],
          ['Spend It', 'What is left is safe to\u00a0spend.'],
          ['Report It', 'Download a PDF or\u00a0CSV.'],
        ]}
        skills={[
          ['Skills', ['Budgeting', 'Cash Flow', 'Financial Reporting', 'Data Visualization', 'UX Design', 'Interaction Design', 'Responsive Design', 'Accessibility', 'Product Thinking', 'Clear Communication', 'Problem Solving', 'Attention to Detail']],
          ['Software and Libraries', ['React', 'JavaScript', 'TypeScript', 'Tailwind CSS', 'Chart.js', 'jsPDF', 'Vite', 'Vitest', 'Claude Opus', 'Claude Code', 'GitHub', 'Vercel']],
        ]}
      />
    </>
  );
}
