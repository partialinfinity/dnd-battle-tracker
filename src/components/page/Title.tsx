import { useState } from 'react';
import type { ReactNode } from 'react';
import ExternalLink from './ExternalLink';
import { formatBattleId } from '../../sharing/battleId';
import type { SharingNotice } from '../../sharing/useDungeonMasterSharing';

type Sharing = 'notShared' | 'sharing' | 'suspended';

export const MOVED_MESSAGE = 'Sharing moved to another tab. Resume here to take it back.';
export const UNREACHABLE_MESSAGE =
  "Sharing isn't reaching your Players: the sharing server can't be reached. Retrying…";

function shareLink(battleId: string) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('battle', formatBattleId(battleId));
  return url.toString();
}

function noticeText(sharing: Sharing, notice: SharingNotice): string | null {
  if (notice === 'moved') return MOVED_MESSAGE;
  if (sharing === 'suspended') return 'Sharing is Suspended: Players keep the last view they saw.';
  if (notice === 'unreachable') return UNREACHABLE_MESSAGE;
  return null;
}

function DungeonMasterSubTitle({ battleId }: { battleId: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const url = shareLink(battleId);

  const copy = async () => {
    try {
      await window.navigator.clipboard.writeText(url);
      setCopied(url);
    } catch {
      setCopied(null);
    }
  };

  return (
    <>
      <ExternalLink url={url}>Player Session {formatBattleId(battleId)}</ExternalLink>{' '}
      <button type="button" className="sub-title--copy" onClick={copy}>
        {copied === url ? 'Link copied' : 'Copy link'}
      </button>
    </>
  );
}

type TitleProps = {
  battleId?: string;
  sharing?: Sharing;
  sharingNotice?: SharingNotice;
  playerSession?: boolean;
  error?: boolean;
};

// The one place that decides the subtitle, or that there is none. Both
// sharing subtitles compile out while sharing is off.
function subTitle({
  battleId,
  sharing = 'notShared',
  playerSession,
  error,
}: TitleProps): ReactNode {
  if (error) return 'Something went wrong!';
  if (!__SHARING__) return null;
  if (playerSession) return battleId ? `Player Session ${formatBattleId(battleId)}` : null;
  if (battleId && sharing !== 'notShared') {
    return <DungeonMasterSubTitle battleId={battleId} />;
  }
  return null;
}

export default function Title(props: TitleProps) {
  const subtitle = subTitle(props);
  const { battleId, sharing = 'notShared', sharingNotice = null, playerSession } = props;
  const notice =
    __SHARING__ && !playerSession && battleId ? noticeText(sharing, sharingNotice) : null;
  const titleClasses = `main-title ${subtitle ? 'main-title__short' : ''}`;

  return (
    <>
      <h1 className={titleClasses}>
        <ExternalLink url="/">D&D Battle Tracker</ExternalLink>
      </h1>
      {subtitle && <h2 className="sub-title">{subtitle}</h2>}
      {notice && (
        <p role="status" className="sub-title--notice">
          {notice}
        </p>
      )}
    </>
  );
}
