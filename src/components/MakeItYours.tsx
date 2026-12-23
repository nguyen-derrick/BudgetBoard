import { Check, Eraser, Plus, RotateCcw } from 'lucide-react';
import { useApp } from '../lib/app-context';
import { ACCENTS, CARDS, freshBoard, LAYOUTS, type Accent, type CardId } from '../lib/board';

/** Name, colour, starting layout and which cards show. Changes appear on the board behind it at once. */
export function MakeItYours({ onDone }: { onDone: () => void }) {
  const { board, arrange, isSample, open } = useApp();
  const shown = new Set(board.cards.map((c) => c.id));
  const same = (name: string) => LAYOUTS[name].cards.map((c) => `${c.id}${c.wide}`).join() === board.cards.map((c) => `${c.id}${c.wide}`).join();

  return (
    <section className="yours" aria-labelledby="yours-title" id="yours">
      <div className="yours-top">
        <h2 id="yours-title">Make It Yours</h2>
        <button type="button" className="s-btn" onClick={onDone}>
          <Check size={17} aria-hidden="true" /> Done
        </button>
      </div>
      <div className="yours-grid">
        <label className="field">
          Board Name
          <input
            className="input"
            maxLength={40}
            placeholder="Maya’s Board"
            value={board.name}
            onChange={(e) => {
              const name = e.target.value;
              arrange((b) => ({ ...b, name }), undefined, 'name');
            }}
          />
        </label>
        <fieldset className="field">
          <legend>Colour</legend>
          <div className="swatches">
            {(Object.keys(ACCENTS) as Accent[]).map((a) => (
              <label key={a} className={`swatch accent-${a}`} title={ACCENTS[a]}>
                <input type="radio" name="accent" checked={board.accent === a} aria-label={ACCENTS[a]} onChange={() => arrange((b) => ({ ...b, accent: a }), `Colour changed to ${ACCENTS[a]}`)} />
                <span aria-hidden="true">{board.accent === a && <Check size={18} strokeWidth={3} />}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="field wide">
          <legend>Start From a Layout</legend>
          <div className="layouts">
            {Object.entries(LAYOUTS).map(([name, l]) => (
              <button key={name} type="button" aria-pressed={same(name)} onClick={() => arrange((b) => ({ ...b, cards: l.cards.map((c) => ({ ...c })) }), `${name} layout on`)}>
                <b>{name}</b>
                <span>{l.about}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="field wide">
          <legend>Cards</legend>
          <div className="chips">
            {(Object.keys(CARDS) as CardId[]).map((id) => (
              <button
                key={id}
                type="button"
                className="chip"
                aria-pressed={shown.has(id)}
                disabled={id === 'safe'}
                onClick={() =>
                  arrange(
                    (b) => ({ ...b, cards: shown.has(id) ? b.cards.filter((c) => c.id !== id) : [...b.cards, { id, wide: false }] }),
                    shown.has(id) ? `${CARDS[id]} hidden` : `${CARDS[id]} added`,
                  )
                }
              >
                {shown.has(id) ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                {CARDS[id]}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="yours-end">
        <button type="button" className="link" onClick={() => arrange((b) => ({ ...freshBoard(), note: b.note, touched: b.touched }), 'Layout reset')}>
          <RotateCcw size={16} aria-hidden="true" /> Reset Layout
        </button>
        {isSample && (
          <button type="button" className="link" onClick={() => open({ kind: 'fresh' })}>
            <Eraser size={16} aria-hidden="true" /> Clear the Sample Data
          </button>
        )}
      </div>
    </section>
  );
}
