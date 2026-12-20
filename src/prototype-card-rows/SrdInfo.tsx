// PROTOTYPE (#216), throwaway: the ⓘ beside an add form's name, once it names something in the SRD.
import { useRef, useState } from 'react';
import { Info } from 'lucide-react';
import SpellPopover from '../components/creature/card/spells/SpellPopover';
import SrdText from '../components/creature/card/spells/SrdText';
import useSpellLookup from '../components/creature/card/spells/useSpellLookup';

export type SrdPick = {
  name: string;
  srdSpell?: string;
  srdMonster?: string;
  ability?: boolean;
};

function Text({ name, srdSpell, srdMonster, ability }: SrdPick) {
  const found = useSpellLookup({ id: 0, name, srdSpell, srdMonster }, ability);
  return <SrdText found={found} />;
}

export default function SrdInfo({ pick }: { pick: SrdPick }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        type="button"
        ref={button}
        className="proto-info"
        aria-label={`${pick.name} details`}
        title="Details"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Info size={18} aria-hidden="true" />
      </button>
      {open && (
        <SpellPopover title={pick.name} anchorRef={button} onClose={() => setOpen(false)}>
          <Text {...pick} />
        </SpellPopover>
      )}
    </>
  );
}
