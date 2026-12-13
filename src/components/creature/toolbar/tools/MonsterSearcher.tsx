import ExternalLink from '../../../page/ExternalLink';
import DragonHeadIcon from '../../../glyphs/DragonHeadIcon';
import { getRawName } from '../../../../state/CreatureManager';

function MonsterSearcher({ search }: { search: string }) {
  const rawSearch = getRawName(search);
  const encodedSearch = encodeURIComponent(rawSearch);
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;
  const largeButtonClass = `${buttonClass}__large`;

  return (
    <ExternalLink
      url={`https://www.dndbeyond.com/monsters?filter-search=${encodedSearch}&sort=cr`}
      className={`button ${textButtonClass} ${largeButtonClass}`}
      ariaLabel={`Search ${rawSearch} on D&D Beyond`}
      title="D&D Beyond Monster Search"
    >
      <DragonHeadIcon />
      Search Stat Block
    </ExternalLink>
  );
}

export default MonsterSearcher;
