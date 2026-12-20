import { Zap, ZapOff } from 'lucide-react';
import { reactionOf, reactionText } from '../../../display/reaction';
import type { DisplayedCreature } from '../../../domain/types';

const icon = { size: 16, strokeWidth: 1.75, 'aria-hidden': true } as const;

/**
 * A Creature's Reaction, in its card header beside AC and Init (#223): a click
 * marks it used, and another restores it. While the Creature can't react, it
 * says why on hover and can't be clicked. On the Dungeon Master's card and its
 * Controller's alone.
 */
export default function ReactionChip({
  creature,
  onChange,
  blockedReason,
}: {
  creature: DisplayedCreature;
  onChange: (used: boolean) => void;
  /** Greyed out, with why: a Controller's card while the Dungeon Master is away. */
  blockedReason?: string;
}) {
  const reaction = reactionOf(creature);
  const text = reactionText(reaction);
  const blocked = !!blockedReason || reaction.state === 'cantReact';
  const title =
    blockedReason ??
    (reaction.state === 'cantReact' ? text : reaction.state === 'used' ? 'Restore' : 'Mark used');
  return (
    <button
      type="button"
      className={`reaction-chip reaction-chip__${reaction.state}`}
      aria-label={`${creature.name}: ${text}`}
      aria-disabled={blocked || undefined}
      title={title}
      onClick={() => !blocked && onChange(reaction.state === 'available')}
    >
      {reaction.state === 'available' ? <Zap {...icon} /> : <ZapOff {...icon} />}
      <span className="reaction-chip--label">Reaction</span>
    </button>
  );
}
