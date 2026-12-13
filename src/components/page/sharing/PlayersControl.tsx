// The toolbar's Players button, beside Share, and its panel (a bottom sheet on
// a phone): the Controllers, with the Creatures they Control, then the other
// Players the Dungeon Master has heard from since this page loaded. Each
// Player can be granted Control from here. A display name is only ever shown
// as plain text.

import { useLayoutEffect, useRef, useState } from 'react';
import { Users, X } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import Sheet from '../../widgets/Sheet';
import usePopoverDismiss from '../../widgets/usePopoverDismiss';
import usePresence, { POPOVER_EXIT } from './usePresence';
import { playerLabels } from '../../../sharing/roster';
import type { RosterPlayer } from '../../../sharing/roster';
import type { Creature } from '../../../domain/types';

type PlayersControlProps = {
  /** Controllers first, then the rest. */
  players: RosterPlayer[];
  creatures: Creature[];
  onGrant: (creatureId: number, playerId: string) => void;
  onRevoke: (creatureId: number) => void;
};

/** Every Creature, ticked when the Player holds it: ticking another moves its Control. */
function GrantChecklist({
  player,
  label,
  labels,
  creatures,
  onGrant,
  onRevoke,
}: Omit<PlayersControlProps, 'players'> & {
  player: RosterPlayer;
  label: string;
  labels: Map<string, string>;
}) {
  return (
    <fieldset className="players--checklist">
      <legend className="visually-hidden">Grant {label} Control</legend>
      {creatures.map(({ id, name, shownToPlayers, controllerId }) => {
        const mine = controllerId === player.playerId;
        const elsewhere = controllerId && !mine ? labels.get(controllerId) : null;
        return (
          <label key={id} className="players--check">
            <input
              type="checkbox"
              checked={mine}
              onChange={() => (mine ? onRevoke(id) : onGrant(id, player.playerId))}
            />
            <span>{name}</span>
            {!shownToPlayers && (
              <>
                {' '}
                <span className="players--meta">hidden</span>
              </>
            )}
            {elsewhere && (
              <>
                {' '}
                <span className="players--meta">{elsewhere} → moves</span>
              </>
            )}
          </label>
        );
      })}
    </fieldset>
  );
}

export default function PlayersControl({
  players,
  creatures,
  onGrant,
  onRevoke,
}: PlayersControlProps) {
  const [open, setOpen] = useState(false);
  const [granting, setGranting] = useState<string | null>(null);
  const [mounted, leaving] = usePresence(open, POPOVER_EXIT);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const labels = playerLabels(players);
  const name = `Players ${players.length}`;
  const controllers = players.filter(({ controller }) => controller);
  const others = players.filter(({ controller }) => !controller);

  const close = (returnFocus: boolean) => {
    setOpen(false);
    setGranting(null);
    if (returnFocus) buttonRef.current?.focus();
  };
  usePopoverDismiss(open, wrapperRef, close);

  useLayoutEffect(() => {
    if (open) panelRef.current?.querySelector('button')?.focus();
  }, [open]);

  const row = (player: RosterPlayer) => {
    const { playerId } = player;
    const label = labels.get(playerId)!;
    const held = creatures.filter(({ controllerId }) => controllerId === playerId);
    const isGranting = granting === playerId;
    return (
      <li key={playerId} className="players--player">
        <div className="players--head">
          <span className="players--name" data-testid="player-name">
            {label}
          </span>
          {!player.heard && <span className="players--meta">not heard from since reload</span>}
          <button
            type="button"
            className="players--link"
            aria-expanded={isGranting}
            onClick={() => setGranting(isGranting ? null : playerId)}
          >
            {isGranting ? 'Done' : 'Grant Control…'}
          </button>
        </div>
        {held.length > 0 && (
          <ul className="players--chips" aria-label={`${label} Controls`}>
            {held.map((creature) => (
              <li key={creature.id} className="players--chip">
                {creature.name}
                <button
                  type="button"
                  className="players--revoke"
                  aria-label={`Revoke Control of ${creature.name}`}
                  title="Revoke Control"
                  onClick={() => onRevoke(creature.id)}
                >
                  <X {...iconProps} size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {isGranting && (
          <GrantChecklist
            player={player}
            label={label}
            labels={labels}
            creatures={creatures}
            onGrant={onGrant}
            onRevoke={onRevoke}
          />
        )}
      </li>
    );
  };

  return (
    <div className="share players" ref={wrapperRef}>
      <button
        type="button"
        ref={buttonRef}
        className="share--button players--button"
        aria-label={name}
        title={name}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={mounted ? 'players-popover' : undefined}
        onClick={() => (open ? close(false) : setOpen(true))}
      >
        <Users {...iconProps} />
        <span className="players--word">Players</span>{' '}
        <span className="players--count">{players.length}</span>
      </button>
      {mounted && (
        <Sheet
          id="players-popover"
          labelledBy="players-popover-heading"
          className="share-popover players-popover"
          leaving={leaving}
          onDismiss={() => close(false)}
          sheetRef={panelRef}
        >
          <button
            type="button"
            className="share-popover--close"
            onClick={() => close(true)}
            aria-label="Close Players"
            title="Close Players"
          >
            <X {...iconProps} />
          </button>
          <h2 className="share-popover--heading" id="players-popover-heading">
            Players
          </h2>
          {players.length === 0 && (
            <p className="share-popover--text">
              No Players have joined yet. Send them the share link.
            </p>
          )}
          {controllers.length > 0 && (
            <>
              <h3 className="players--section" id="players-controllers">
                Controllers
              </h3>
              <ul className="players--list" aria-labelledby="players-controllers">
                {controllers.map(row)}
              </ul>
            </>
          )}
          {others.length > 0 && (
            <>
              <h3 className="players--section" id="players-also-joined">
                Also joined
              </h3>
              <ul className="players--list" aria-labelledby="players-also-joined">
                {others.map(row)}
              </ul>
            </>
          )}
        </Sheet>
      )}
    </div>
  );
}
