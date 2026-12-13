import type { ReactNode } from 'react';
import BattleMenu from '../page/battle-toolbar/BattleMenu';
import Timer from '../page/Timer';
import CopyLink from '../page/sharing/CopyLink';
import { displayBattleId } from '../../sharing/battleId';
import { sessionStatus, type PlayerViewStatus } from '../../display/playerSession';

/**
 * The Player Session's toolbar: the Dungeon Master's, with their controls
 * taken out. ☰ · the title · Round · Time (not on a phone) · the Player's
 * name pill · Copy link · the status pill. Whose turn it is lives in the Now
 * line under it. Copy link copies the Shared Battle's link, Battle Key and
 * all, written as the Dungeon Master's would be, so Players can pass it on;
 * the key is never shown.
 */
export default function PlayerToolbar({
  battleId,
  link,
  status,
  round,
  secondsElapsed,
  showsBattle,
  rulesSearchOpen,
  toggleRulesSearch,
  namePill,
}: {
  battleId: string | null;
  link: string | null;
  status: PlayerViewStatus;
  round: number;
  secondsElapsed: number;
  showsBattle: boolean;
  rulesSearchOpen: boolean;
  toggleRulesSearch: () => void;
  /** The Player's display name, once they have joined. */
  namePill?: ReactNode;
}) {
  const { pill, tone } = sessionStatus(status);
  const started = showsBattle && round > 0;
  return (
    <header className="battle-toolbar player-toolbar">
      <BattleMenu
        playerSession
        rulesSearchOpen={rulesSearchOpen}
        toggleRulesSearch={toggleRulesSearch}
      />
      <h1 className="player-toolbar--brand">
        <span className="player-toolbar--title">D&D Battle Tracker</span>
        {battleId && (
          <span className="player-toolbar--session">
            Player Session {displayBattleId(battleId)}
          </span>
        )}
      </h1>
      <section aria-label="round" className="battle-toolbar--stat">
        Round
        <div className="battle-toolbar--stat-value">{started ? round : '—'}</div>
      </section>
      <section aria-label="time" className="battle-toolbar--stat battle-toolbar--stat__extra2">
        Time
        {started ? (
          <Timer startTime={secondsElapsed} className="battle-toolbar--stat-value" />
        ) : (
          <div className="battle-toolbar--stat-value">—</div>
        )}
      </section>
      {namePill}
      {link && <CopyLink url={link} className="player-toolbar--copy" />}
      <span className={`session-pill session-pill__${tone}`}>
        <span className="session-pill--dot" aria-hidden="true" />
        <span className="visually-hidden">Session: </span>
        {pill}
      </span>
    </header>
  );
}
