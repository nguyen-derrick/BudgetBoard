import { Card } from '../components/Card';
import { useApp } from '../lib/app-context';

export function Note() {
  const { board, arrange } = useApp();
  return (
    <Card id="note" title="Note">
      <textarea
        aria-labelledby="card-note"
        maxLength={600}
        rows={4}
        placeholder="Anything worth remembering"
        value={board.note}
        onChange={(e) => {
          const note = e.target.value;
          arrange((b) => ({ ...b, note }), undefined, 'note');
        }}
      />
    </Card>
  );
}
