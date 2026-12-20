import { useRef, useState } from 'react';
import { Info } from 'lucide-react';
import SpellPopover from './SpellPopover';
import SrdText from './SrdText';
import useSpellLookup from './useSpellLookup';

/** What an Add form's name matches in the SRD: a spell, or the monster's own ability. */
export type SrdMatch = {
  name: string;
  srdSpell?: string;
  srdMonster?: string;
  /** An ability or a Legendary Action, whose text is in its monster's stat block. */
  ability?: boolean;
};

function MatchText({ name, srdSpell, srdMonster, ability }: SrdMatch) {
  const found = useSpellLookup({ id: 0, name, srdSpell, srdMonster }, ability);
  return <SrdText found={found} />;
}

/**
 * The ⓘ beside an Add form's name once it matches the SRD: it opens what the
 * SRD says of it, over the dialog.
 */
export default function SrdInfo({ match }: { match: SrdMatch }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        type="button"
        ref={button}
        className="spell-add--info"
        aria-label={`${match.name} details`}
        title="Details"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Info size={18} aria-hidden="true" />
      </button>
      {open && (
        <SpellPopover title={match.name} anchorRef={button} onClose={() => setOpen(false)}>
          <MatchText {...match} />
        </SpellPopover>
      )}
    </>
  );
}
