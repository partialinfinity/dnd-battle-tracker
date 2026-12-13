// PROTOTYPE (throwaway, branch prototype/grant-control) for "How should the
// Dungeon Master see joined Players (the roster) and grant or revoke Control of
// a Creature, and how does the notice look when a Controller releases Control?"
//
// Three variants on the real Dungeon Master page, switched by ?variant=A|B|C:
//   A  Creature first: Control lives in each Creature's More menu, the roster is
//      a read-only list in the Share popover, a release is a bar under the toolbar.
//   B  Player first: a Players button beside Share opens a panel where each Player
//      gets and loses Creatures; a release lights a badge and logs in the panel.
//   C  Ambient: a roster strip under the toolbar, a Controller pill on every card
//      that grants, moves and revokes; a release shows on the card itself.
// The roster and Control are an in-memory stub (store.ts); nothing reaches the relay.
import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Hand,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import {
  VARIANTS,
  VARIANT_NAMES,
  active,
  controlledBy,
  dismissNotice,
  findPlayer,
  grant,
  markRead,
  playerLabel,
  reportCreatures,
  reportTurn,
  revoke,
  roster,
  seedControl,
  setSpotlight,
  setVariant,
  simulateJoin,
  simulateRelease,
  useControl,
  type Notice,
  type Player,
} from './store';
import seedBattle from './seedBattle';
import type { Battle, Creature } from '../domain/types';
import './control.css';

const icon = { size: 16, strokeWidth: 1.75, 'aria-hidden': true } as const;

let setBattle: React.Dispatch<React.SetStateAction<Battle>> | null = null;

/** Called by DungeonMasterApp: keeps the stub in step with the real Battle. */
export function useControlBridge(
  battle: Battle,
  setState: React.Dispatch<React.SetStateAction<Battle>>,
  turn: string,
) {
  setBattle = setState;
  useEffect(() => {
    if (active) reportCreatures(battle.creatures);
  }, [battle.creatures]);
  useEffect(() => {
    if (active) reportTurn(turn);
  }, [turn]);
}

function noticeText(n: Notice) {
  const player = findPlayer(n.playerId);
  return `${player ? playerLabel(player) : 'A Player'} released Control of ${n.creatureName}`;
}

/** Pick a Player for a Creature: shared by A and C. */
function PlayerPicker({
  creature,
  onDone,
  compact,
}: {
  creature: Creature;
  onDone?: () => void;
  compact?: boolean;
}) {
  const s = useControl();
  const current = s.controllers[creature.id];
  const pick = (id: string | null) => {
    if (id) grant(creature.id, id);
    else revoke(creature.id);
    onDone?.();
  };
  return (
    <div className={`ctl-picker${compact ? ' ctl-picker__compact' : ''}`} role="radiogroup">
      <button
        type="button"
        role="radio"
        aria-checked={!current}
        className="ctl-picker--option"
        onClick={() => pick(null)}
      >
        <span className="ctl-picker--name">{current ? 'Revoke Control' : 'Nobody'}</span>
        <span className="ctl-picker--meta">Dungeon Master only</span>
      </button>
      {roster(s).map((p) => {
        const count = controlledBy(p.id, s).length;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={current === p.id}
            className="ctl-picker--option"
            onClick={() => pick(p.id)}
          >
            <span className="ctl-picker--name">{playerLabel(p, s.players)}</span>
            <span className="ctl-picker--meta">
              {!p.heard
                ? 'not heard from since reload'
                : count > 0
                  ? `Controls ${count}`
                  : 'joined'}
            </span>
          </button>
        );
      })}
      {current && <p className="ctl-hint">Picking another Player moves Control to them.</p>}
    </div>
  );
}

/* ----------------------------- Card header ----------------------------- */

export function ControlCardSlot({ creature }: { creature: Creature }) {
  const s = useControl();
  if (!active) return null;
  const player = findPlayer(s.controllers[creature.id]);
  if (s.variant === 'A') return player ? <MarkerA player={player} /> : null;
  if (s.variant === 'B') return player ? <AvatarB player={player} /> : null;
  return <PillC creature={creature} player={player} />;
}

function MarkerA({ player }: { player: Player }) {
  const label = playerLabel(player);
  return (
    <p className="card-alias ctl-marker" title={`Controlled by ${label}`}>
      <Gamepad2 {...icon} size={14} />
      <span className="visually-hidden">Controlled by </span>
      {label}
    </p>
  );
}

const HUES = [18, 140, 210, 280, 330, 60, 180];
function hue(id: string) {
  return HUES[parseInt(id.slice(0, 2), 16) % HUES.length];
}

function AvatarB({ player }: { player: Player }) {
  const label = playerLabel(player);
  return (
    <span
      className="ctl-avatar"
      style={{ '--ctl-hue': hue(player.id) } as React.CSSProperties}
      title={`Controlled by ${label}`}
    >
      {(player.name ?? '?').slice(0, 1).toUpperCase()}
      <span className="visually-hidden">Controlled by {label}</span>
    </span>
  );
}

function PillC({ creature, player }: { creature: Creature; player?: Player }) {
  const s = useControl();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useOutside(ref, open, () => setOpen(false));
  const lit = !!player && s.spotlight === player.id;
  const released = s.notices.filter((n) => n.creatureId === creature.id && n.turn === s.turn);
  return (
    <span className="ctl-pill-wrap" ref={ref}>
      <button
        type="button"
        className={`ctl-pill${player ? ' ctl-pill__held' : ''}${lit ? ' ctl-pill__lit' : ''}`}
        style={player ? ({ '--ctl-hue': hue(player.id) } as React.CSSProperties) : undefined}
        aria-expanded={open}
        aria-label={
          player
            ? `${creature.name} Controlled by ${playerLabel(player)}`
            : `Grant Control of ${creature.name}`
        }
        onClick={() => setOpen((o) => !o)}
      >
        {player ? <Gamepad2 {...icon} size={14} /> : <UserPlus {...icon} size={14} />}
        <span>{player ? playerLabel(player) : 'Player'}</span>
        <ChevronDown {...icon} size={12} />
      </button>
      {open && (
        <div className="ctl-pop">
          <p className="ctl-pop--heading">Who Controls {creature.name}?</p>
          <PlayerPicker creature={creature} compact onDone={() => setOpen(false)} />
        </div>
      )}
      {released.map((n) => (
        <span key={n.key} className="ctl-ribbon" role="status">
          <Hand {...icon} size={14} />
          {noticeText(n).replace(` of ${n.creatureName}`, '')}
          <button
            type="button"
            className="ctl-link"
            onClick={() => {
              grant(n.creatureId, n.playerId);
              dismissNotice(n.key);
            }}
          >
            Give back
          </button>
          <button
            type="button"
            className="ctl-x"
            aria-label="Dismiss"
            onClick={() => dismissNotice(n.key)}
          >
            <X {...icon} size={14} />
          </button>
        </span>
      ))}
    </span>
  );
}

/* ------------------------------ More menu ------------------------------ */

export function ControlMoreSlot({ creature }: { creature: Creature }) {
  const s = useControl();
  if (!active || s.variant !== 'A') return null;
  return (
    <fieldset className="ctl-more">
      <legend className="ctl-more--legend">
        <Gamepad2 {...icon} /> Control
      </legend>
      <PlayerPicker creature={creature} />
    </fieldset>
  );
}

/* ---------------------------- Share popover ---------------------------- */

export function ControlShareSlot() {
  const s = useControl();
  if (!active || s.variant !== 'A') return null;
  return (
    <section className="ctl-share">
      <h3 className="ctl-share--heading">
        <Users {...icon} /> Players ({s.players.length})
      </h3>
      <ul className="ctl-share--list">
        {roster(s).map((p) => {
          const held = controlledBy(p.id, s);
          return (
            <li key={p.id} className="ctl-share--row">
              <span className="ctl-share--name">{playerLabel(p, s.players)}</span>
              <span className="ctl-share--meta">
                {held.length > 0 ? held.map((c) => c.name).join(', ') : 'watching'}
                {!p.heard && ' · not heard from since reload'}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="ctl-hint">Grant Control from a Creature&apos;s More menu.</p>
    </section>
  );
}

/* --------------------------- Toolbar (B only) --------------------------- */

export function ControlToolbarSlot() {
  const s = useControl();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, open, () => setOpen(false));
  if (!active || s.variant !== 'B') return null;
  return (
    <div className="ctl-toolbar" ref={ref}>
      <button
        type="button"
        className="share--button ctl-toolbar--button"
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          markRead();
        }}
      >
        <Users {...icon} size={18} />
        <span>Players {s.players.length}</span>
        {s.unread > 0 && <span className="ctl-badge">{s.unread}</span>}
      </button>
      {open && <PanelB onClose={() => setOpen(false)} />}
    </div>
  );
}

function PanelB({ onClose }: { onClose: () => void }) {
  const s = useControl();
  const [granting, setGranting] = useState<string | null>(null);
  const list = roster(s);
  const controllers = list.filter((p) => controlledBy(p.id, s).length > 0);
  const watchers = list.filter((p) => controlledBy(p.id, s).length === 0);

  const row = (p: Player) => {
    const held = controlledBy(p.id, s);
    return (
      <li key={p.id} className="ctl-panel--player">
        <div className="ctl-panel--head">
          <AvatarB player={p} />
          <span className="ctl-panel--name">{playerLabel(p, s.players)}</span>
          {!p.heard && <span className="ctl-panel--meta">not heard from since reload</span>}
          <button
            type="button"
            className="ctl-link"
            aria-expanded={granting === p.id}
            onClick={() => setGranting(granting === p.id ? null : p.id)}
          >
            {granting === p.id ? 'Done' : 'Grant Control…'}
          </button>
        </div>
        {held.length > 0 && (
          <div className="ctl-chips">
            {held.map((c) => (
              <span key={c.id} className="ctl-chip">
                {c.name}
                <button
                  type="button"
                  className="ctl-x"
                  aria-label={`Revoke Control of ${c.name}`}
                  title="Revoke Control"
                  onClick={() => revoke(c.id)}
                >
                  <X {...icon} size={13} />
                </button>
              </span>
            ))}
          </div>
        )}
        {granting === p.id && (
          <ul className="ctl-checklist">
            {s.creatures.map((c) => {
              const owner = findPlayer(s.controllers[c.id]);
              const mine = owner?.id === p.id;
              return (
                <li key={c.id}>
                  <label className="ctl-check">
                    <input
                      type="checkbox"
                      checked={mine}
                      onChange={() => (mine ? revoke(c.id) : grant(c.id, p.id))}
                    />
                    <span>{c.name}</span>
                    {!c.shownToPlayers && <span className="ctl-check--meta">hidden</span>}
                    {owner && !mine && (
                      <span className="ctl-check--meta">{playerLabel(owner)} → moves</span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div className="share-popover ctl-panel" role="dialog" aria-label="Players">
      <button type="button" className="share-popover--close" onClick={onClose} aria-label="Close">
        <X {...icon} size={20} />
      </button>
      <h2 className="share-popover--heading">Players</h2>
      {s.notices.length > 0 && (
        <ul className="ctl-log">
          {[...s.notices].reverse().map((n) => (
            <li key={n.key} className="ctl-log--item">
              <Hand {...icon} size={14} />
              <span>{noticeText(n)}</span>
              <button
                type="button"
                className="ctl-x"
                aria-label="Dismiss"
                onClick={() => dismissNotice(n.key)}
              >
                <X {...icon} size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {controllers.length > 0 && (
        <>
          <h3 className="ctl-panel--section">Controllers</h3>
          <ul className="ctl-panel--list">{controllers.map(row)}</ul>
        </>
      )}
      {watchers.length > 0 && (
        <>
          <h3 className="ctl-panel--section">Also joined</h3>
          <ul className="ctl-panel--list">{watchers.map(row)}</ul>
        </>
      )}
    </div>
  );
}

/* -------------------------- Under the toolbar -------------------------- */

export function ControlBelowToolbar() {
  const s = useControl();
  if (!active) return null;
  if (s.variant === 'A') return <NoticeBarA notices={s.notices} />;
  if (s.variant === 'C') return <StripC />;
  return null;
}

function NoticeBarA({ notices }: { notices: Notice[] }) {
  if (notices.length === 0) return null;
  return (
    <div className="ctl-notices">
      {notices.map((n) => (
        <div key={n.key} role="status" className="ctl-notice">
          <Hand {...icon} size={18} />
          <span className="ctl-notice--text">{noticeText(n)}</span>
          <button
            type="button"
            className="ctl-notice--action"
            onClick={() => {
              grant(n.creatureId, n.playerId);
              dismissNotice(n.key);
            }}
          >
            Grant again
          </button>
          <button
            type="button"
            className="ctl-x"
            aria-label="Dismiss"
            onClick={() => dismissNotice(n.key)}
          >
            <X {...icon} />
          </button>
        </div>
      ))}
    </div>
  );
}

function StripC() {
  const s = useControl();
  return (
    <div className="ctl-strip" aria-label="Players">
      <span className="ctl-strip--label">
        <Users {...icon} /> Players
      </span>
      {roster(s).map((p) => {
        const count = controlledBy(p.id, s).length;
        return (
          <button
            key={p.id}
            type="button"
            className={`ctl-strip--player${count ? ' ctl-strip--player__held' : ''}${s.spotlight === p.id ? ' ctl-strip--player__lit' : ''}${p.heard ? '' : ' ctl-strip--player__unheard'}`}
            style={{ '--ctl-hue': hue(p.id) } as React.CSSProperties}
            aria-pressed={s.spotlight === p.id}
            title={p.heard ? 'Highlight their Creatures' : 'Not heard from since reload'}
            onClick={() => setSpotlight(p.id)}
          >
            {playerLabel(p, s.players)}
            {count > 0 && <span className="ctl-strip--count">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------ Switcher ------------------------------ */

export function PrototypeSwitcher() {
  const s = useControl();
  const [showState, setShowState] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, [contenteditable]')) return;
      if (e.key === 'ArrowLeft' && e.altKey) step(-1);
      if (e.key === 'ArrowRight' && e.altKey) step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  if (!active) return null;
  const i = VARIANTS.indexOf(s.variant);
  const step = (d: number) => setVariant(VARIANTS[(i + d + VARIANTS.length) % VARIANTS.length]);
  const seed = () =>
    setBattle?.((b) => {
      const seeded = seedBattle(b);
      queueMicrotask(() => seedControl(seeded.creatures));
      return seeded;
    });
  const held = Object.keys(s.controllers).length;

  return (
    <>
      {showState && (
        <pre className="ctl-state">
          {JSON.stringify(
            {
              controllers: Object.fromEntries(
                Object.entries(s.controllers).map(([id, p]) => [
                  s.creatures.find((c) => c.id === Number(id))?.name ?? id,
                  playerLabel(findPlayer(p)!),
                ]),
              ),
              roster: roster(s).map(
                (p) => `${playerLabel(p, s.players)}${p.heard ? '' : ' (saved, unheard)'}`,
              ),
              notices: s.notices.map(noticeText),
              unread: s.unread,
            },
            null,
            2,
          )}
        </pre>
      )}
      <div className="proto-switcher" role="toolbar" aria-label="Prototype switcher">
        <button type="button" onClick={() => step(-1)} aria-label="Previous variant" title="Alt+←">
          <ChevronLeft size={16} />
        </button>
        <span className="proto-switcher--label">
          {s.variant} ({VARIANT_NAMES[s.variant]})
        </span>
        <button type="button" onClick={() => step(1)} aria-label="Next variant" title="Alt+→">
          <ChevronRight size={16} />
        </button>
        <span className="proto-switcher--sep" />
        <button type="button" onClick={seed}>
          Seed battle
        </button>
        <button type="button" onClick={simulateJoin}>
          <UserPlus size={14} /> Player joins
        </button>
        <button type="button" onClick={simulateRelease} disabled={held === 0}>
          <UserX size={14} /> A Controller releases
        </button>
        <button type="button" aria-pressed={showState} onClick={() => setShowState((v) => !v)}>
          State
        </button>
      </div>
    </>
  );
}

function useOutside(
  ref: React.RefObject<HTMLElement | null>,
  open: boolean,
  close: () => void,
): void {
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  });
}
