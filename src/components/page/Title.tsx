import type { ReactNode } from 'react';
import ExternalLink from './ExternalLink';
import { formatBattleId } from '../../sharing/battleId';

type TitleProps = {
  battleId?: string;
  playerSession?: boolean;
  error?: boolean;
};

// The one place that decides the subtitle, or that there is none. The
// Dungeon Master's sharing lives in the toolbar's Share button instead.
function subTitle({ battleId, playerSession, error }: TitleProps): ReactNode {
  if (error) return 'Something went wrong!';
  if (!__SHARING__) return null;
  if (playerSession) return battleId ? `Player Session ${formatBattleId(battleId)}` : null;
  return null;
}

export default function Title(props: TitleProps) {
  const subtitle = subTitle(props);
  const titleClasses = `main-title ${subtitle ? 'main-title__short' : ''}`;

  return (
    <>
      <h1 className={titleClasses}>
        <ExternalLink url="/">D&D Battle Tracker</ExternalLink>
      </h1>
      {subtitle && <h2 className="sub-title">{subtitle}</h2>}
    </>
  );
}
