import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import ExternalLink from './ExternalLink';

type PlayerLink = { url: string | null; copied: boolean };

function DungeonMasterSubTitle({ battleId }: { battleId?: string }) {
  const [playerLink, setPlayerLink] = useState<PlayerLink>({ url: null, copied: false });

  useEffect(() => {
    if (battleId) {
      const url = new URL(window.location.href);
      url.searchParams.set('battle', battleId);
      url.hash = '';
      const playerSessionUrl = url.toString();
      const copyPlayerLink = async () => {
        try {
          await window.navigator.clipboard.writeText(playerSessionUrl);
          setPlayerLink({ url: playerSessionUrl, copied: true });
        } catch {
          setPlayerLink({ url: playerSessionUrl, copied: false });
        }
      };
      copyPlayerLink();
    }
  }, [battleId]);

  const { url, copied } = playerLink;

  if (!battleId || !url) {
    return <>. . .</>;
  }

  return (
    <ExternalLink url={url}>
      Player session
      {` ${battleId}`}
      {copied && ' (link copied)'}
    </ExternalLink>
  );
}

type TitleProps = {
  shareEnabled?: boolean;
  battleId?: string;
  playerSession?: boolean;
  error?: boolean;
};

// The one place that decides the subtitle, or that there is none. Both
// sharing subtitles compile out while sharing is off.
function subTitle({ shareEnabled, battleId, playerSession, error }: TitleProps): ReactNode {
  if (error) return 'Something went wrong!';
  if (!__SHARING__) return null;
  if (playerSession) return `Player Session ${battleId}`;
  if (shareEnabled) return <DungeonMasterSubTitle battleId={battleId} />;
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
