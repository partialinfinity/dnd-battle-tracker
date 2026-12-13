import { useContext, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, Gamepad2, UserPlus } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import usePopoverDismiss from '../../widgets/usePopoverDismiss';
import ControlContext from '../../app/ControlContext';
import { NOT_HEARD, playerLabels, type RosterPlayer } from '../../../sharing/roster';
import type { Creature } from '../../../domain/types';

function playerStatus(player: RosterPlayer, controls: number) {
  if (!player.heard) return NOT_HEARD;
  return controls > 0 ? `Controls ${controls}` : 'joined';
}

/**
 * Who Controls a Creature, on its card's header: the Controller, or a dashed
 * + Player. It opens a picker of the roster; picking another Player moves
 * Control, and revoking it asks nothing.
 */
export default function ControllerPill({ creature }: { creature: Creature }) {
  const control = useContext(ControlContext);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };
  usePopoverDismiss(open, wrapperRef, close);

  // The menu opens on the current choice.
  useLayoutEffect(() => {
    if (open) menuRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, [open]);

  if (!control) return null;

  const { id, name, controllerId } = creature;
  const labels = playerLabels(control.players);
  const controller = controllerId ? labels.get(controllerId) : undefined;
  const held = !!controllerId;
  const pick = (playerId: string | null) => {
    if (playerId) control.grant(id, playerId);
    else control.revoke(id);
    close(true);
  };
  // Up and Down wrap; Home and End go to the ends. Picking is Enter, Space or a click.
  const onMenuKeyDown = (event: KeyboardEvent) => {
    const options = [...menuRef.current!.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
    const at = options.indexOf(document.activeElement as HTMLElement);
    const last = options.length - 1;
    const to = {
      ArrowDown: at === last ? 0 : at + 1,
      ArrowUp: at <= 0 ? last : at - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    options[to].focus();
  };

  return (
    <span className="controller-pill" ref={wrapperRef}>
      <button
        type="button"
        ref={buttonRef}
        className={`controller-pill--button ${held ? 'controller-pill--button__held' : ''}`}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={
          held ? `${name} Controlled by ${controller}` : `Grant Control of ${name} to a Player`
        }
        onClick={() => setOpen((was) => !was)}
      >
        {held ? <Gamepad2 {...iconProps} size={14} /> : <UserPlus {...iconProps} size={14} />}
        <span className="controller-pill--name">{held ? controller : 'Player'}</span>
        <ChevronDown {...iconProps} size={12} />
      </button>
      {open && (
        <div className="controller-pill--popover">
          <p className="controller-pill--heading" id={`controller-pill-${id}`}>
            Who Controls {name}?
          </p>
          <div
            role="menu"
            tabIndex={-1}
            ref={menuRef}
            aria-labelledby={`controller-pill-${id}`}
            onKeyDown={onMenuKeyDown}
          >
            <button
              type="button"
              role="menuitemradio"
              aria-checked={!held}
              tabIndex={-1}
              className="controller-pill--option"
              onClick={() => pick(null)}
            >
              <span className="controller-pill--option-name">
                {held ? 'Revoke Control' : 'Nobody'}
              </span>
              <span className="controller-pill--option-status">Dungeon Master only</span>
            </button>
            {control.players.map((player) => (
              <button
                key={player.playerId}
                type="button"
                role="menuitemradio"
                aria-checked={controllerId === player.playerId}
                tabIndex={-1}
                className="controller-pill--option"
                onClick={() => pick(player.playerId)}
              >
                <span className="controller-pill--option-name">{labels.get(player.playerId)}</span>
                <span className="controller-pill--option-status">
                  {playerStatus(player, control.controlledCount(player.playerId))}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </span>
  );
}
