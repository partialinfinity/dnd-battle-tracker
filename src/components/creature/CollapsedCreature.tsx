import type { DisplayedCreature } from '../../domain/types';

/** A collapsed card's notes, on one line: the rest is on the card already. */
function CollapsedCreature({ creature }: { creature: DisplayedCreature }) {
  const { notes } = creature;
  if (notes.length === 0) return null;
  const text = notes.map((note) => `${note.text[0].toUpperCase()}${note.text.substring(1)}`);
  return <div className="collapsed-creature--notes">{text.join(', ')}</div>;
}

export default CollapsedCreature;
