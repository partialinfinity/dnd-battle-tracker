import { useContext, useEffect, useState } from 'react';
import SrdContext from '../../../app/SrdContext';
import { getSpell } from '../../../../srd';

/**
 * Whether the SRD casts a spell as a Reaction, from its casting time (#224):
 * null until it is known, or where the SRD can't be read.
 */
export default function useSrdReaction(srdSpell: string | null | undefined): boolean | null {
  const loadsSrd = useContext(SrdContext);
  const [found, setFound] = useState<{ id: string; reaction: boolean } | null>(null);
  useEffect(() => {
    if (!loadsSrd || !srdSpell) return undefined;
    let current = true;
    getSpell(srdSpell).then(
      ({ reaction }) => current && setFound({ id: srdSpell, reaction }),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [loadsSrd, srdSpell]);
  return found && found.id === srdSpell ? found.reaction : null;
}
