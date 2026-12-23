import { ScrollText } from 'lucide-react';
import DragonHeadIcon from '../../glyphs/DragonHeadIcon';
import ExternalLink from '../../page/ExternalLink';
import useSrdLookup from '../../srd/useSrdLookup';
import { getRawName } from '../../../state/CreatureManager';
import { monsterSearchUrl } from '../../../client/dndBeyond';
import { listMonsters } from '../../../srd';

/** The SRD's name for a monster, from the list this device keeps: null for one it hasn't got. */
async function findMonsterName(srdMonster: string) {
  const monsters = await listMonsters();
  return monsters.find(({ id }) => id === srdMonster)?.name ?? null;
}

/**
 * The stat block of a Creature from the SRD, or a D&D Beyond search for its
 * name. The link is built here, on each device, never saved or sent.
 */
export default function StatBlockLink({
  name,
  srdMonster,
}: {
  name: string;
  srdMonster?: string | null;
}) {
  const rawName = getRawName(name);
  const srdName = useSrdLookup(srdMonster, findMonsterName).value;
  const fromSrd = !!srdMonster;
  // Until the SRD's name is known, or offline with no list kept, the Creature's own name.
  const url = fromSrd
    ? monsterSearchUrl(srdName ?? rawName)
    : `https://www.dndbeyond.com/monsters?filter-search=${encodeURIComponent(rawName)}&sort=cr`;
  const label = fromSrd ? `${name} stat block` : `Search ${rawName} on D&D Beyond`;
  return (
    <ExternalLink
      url={url}
      className="card-icon-button"
      ariaLabel={label}
      title={fromSrd ? 'Stat block' : 'Search D&D Beyond'}
    >
      {fromSrd ? (
        <ScrollText size={18} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <DragonHeadIcon size={20} />
      )}
    </ExternalLink>
  );
}
