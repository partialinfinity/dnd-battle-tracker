// PROTOTYPE (throwaway, branch prototype/player-control): three Player views
// of Control, switchable with ?variant=A|B|C and the pink bar, on the real
// Player Session (PlayerApp) fed from the in-memory stub in store.ts.
// Open /?proto=player&variant=A under `npm start`.
//
// A, In place: each Creature you Control is the Dungeon Master's full card in
//   the list, with its toolbar; More holds only Release Control. Your name is
//   a chip in the toolbar. Away: your cards' tools grey out.
// B, Dock: a Your Creatures panel under the Now line with big touch controls,
//   one Creature at a time; the list stays read-only. Your name is asked in
//   the panel. Away: the controls stay, and each change says it wasn't sent.
// C, Sheet: your cards in the list carry Edit; it opens a sheet you fill in
//   and Send. Your name is asked as you join. Away: your draft waits, Send off.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  EyeOff,
  Gamepad2,
  LoaderCircle,
  Minus,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import PlayerApp from '../components/app/PlayerApp';
import CreatureWrapper from '../components/creature/CreatureWrapper';
import { createCreatureManagement, type UpdateBattle } from '../components/app/creatureManagement';
import conditionsData from '../domain/conditions';
import {
  addArmorClassToCreature,
  addHitPointsToCreature,
  addInitiativeToCreature,
  addNoteToCreature,
  addTemporaryHealthToCreature,
  addUsedSpellSlots,
  damageCreature,
  healCreature,
  killCreature,
  removeNoteFromCreature,
  stabilizeCreature,
} from '../state/CreatureManager';
import getSecondsElapsed from '../state/TimeManager';
import { ControllerContext } from './ControllerMore';
import {
  VARIANTS,
  VARIANT_NAMES,
  active,
  dismissToast,
  dmDamageAria,
  dmNextTurn,
  dmToggleAway,
  dmToggleControl,
  isMine,
  myCreatures,
  playerBattle,
  releaseControl,
  resetName,
  sendIntent,
  setDisplayName,
  setLatency,
  setVariant,
  stateSummary,
  usePlayerProto,
} from './store';
import type { Battle, Creature, DisplayedCreature, SpellLevel } from '../domain/types';
import type { SharedBattle } from '../sharing/protocol';
import './player.css';

const CONDITIONS = Object.keys(conditionsData);

const LABELS: Record<string, string> = {
  damageCreature: 'HP',
  healCreature: 'HP',
  addHitPointsToCreature: 'max HP',
  addTemporaryHealthToCreature: 'temp HP',
  addArmorClassToCreature: 'AC',
  addInitiativeToCreature: 'initiative',
  enterInitiative: 'initiative',
  addNoteToCreature: 'conditions/notes',
  updateNoteForCreature: 'notes',
  removeNoteFromCreature: 'conditions/notes',
  addUsedSpellSlots: 'spell slots',
  addTotalSpellSlots: 'spell slots',
  addSpell: 'spells',
  addSpellUses: 'spells',
  addSpellTotalUses: 'spells',
  killCreature: 'Down',
  stabilizeCreature: 'Stabilize',
};

/** The real card's tools, each turned into a Controller intent. */
const updateBattle: UpdateBattle =
  (update) =>
  (...args) => {
    const creatureId = args[0] as number;
    const label = LABELS[update.name];
    if (!label) return; // Not on the closed list: the UI shouldn't offer it.
    sendIntent(creatureId, label, (b) => update(b, ...args));
  };
const controllerManagement = createCreatureManagement(updateBattle);

function rename(id: number, name: string) {
  return (b: Battle) => ({
    ...b,
    creatures: b.creatures.map((c) => (c.id === id ? { ...c, name } : c)),
  });
}

function hpText(c: Creature) {
  if (c.healthPoints == null) return 'HP not set';
  const temp = c.temporaryHealthPoints ? ` +${c.temporaryHealthPoints} temp` : '';
  return `${c.healthPoints}/${c.maxHealthPoints} HP${temp}`;
}

function shownAs(name: string | null) {
  if (name === null) return null;
  return name || 'Unnamed Player';
}

// ---------- shared bits ----------

function Pending({ creatureId, what }: { creatureId: number; what?: string }) {
  const s = usePlayerProto();
  const list = s.pending[creatureId] ?? [];
  const shown = what ? list.filter((w) => w === what) : list;
  if (shown.length === 0) return null;
  return (
    <span className="pc-pending" role="status">
      <LoaderCircle size={12} className="pc-spin" aria-hidden="true" />
      {what ? 'sending' : `Sending ${[...new Set(shown)].join(', ')}…`}
    </span>
  );
}

function Markers({ c }: { c: Creature }) {
  return (
    <>
      {!c.shownToPlayers && (
        <span className="pc-tag pc-tag__hidden" title="Only you and the Dungeon Master see it">
          <EyeOff size={12} aria-hidden="true" /> Hidden from others
        </span>
      )}
      {c.shownToPlayers && !c.hitPointsShownToPlayers && (
        <span className="pc-tag pc-tag__hidden" title="Other Players don't see its HP">
          <EyeOff size={12} aria-hidden="true" /> HP hidden from others
        </span>
      )}
    </>
  );
}

function NameForm({
  initial,
  onDone,
  cta = 'Save',
  skip,
}: {
  initial: string;
  onDone: (name: string) => void;
  cta?: string;
  skip?: string;
}) {
  const [value, setValue] = useState(initial);
  return (
    <form
      className="pc-name-form"
      onSubmit={(e) => {
        e.preventDefault();
        onDone(value);
      }}
    >
      <input
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        className="pc-input"
        aria-label="Your name"
        placeholder="e.g. Alice"
        maxLength={24}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button type="submit" className="pc-btn pc-btn__primary">
        {cta}
      </button>
      {skip && (
        <button type="button" className="pc-link" onClick={() => onDone('')}>
          {skip}
        </button>
      )}
    </form>
  );
}

function Confirm({
  name,
  away,
  onRelease,
  onKeep,
}: {
  name: string;
  away: boolean;
  onRelease: () => void;
  onKeep: () => void;
}) {
  return (
    <div className="pc-confirm" role="alertdialog" aria-label={`Release Control of ${name}?`}>
      <p>
        <b>Release Control of {name}?</b> You can&apos;t undo this: only the Dungeon Master can give
        it back.
      </p>
      <div className="pc-row">
        <button type="button" className="pc-btn pc-btn__danger" disabled={away} onClick={onRelease}>
          Release Control
        </button>
        <button type="button" className="pc-btn" onClick={onKeep}>
          Keep it
        </button>
      </div>
      {away && <p className="pc-hint">The Dungeon Master is away: you can release it when they’re back.</p>}
    </div>
  );
}

/** A read-only full card for your own Creature (B and C): HP numbers and all. */
function MyReadOnlyCard({
  c,
  info,
  round,
  children,
  onClick,
}: {
  c: Creature;
  info: { active: boolean; first: boolean };
  round: number;
  children?: ReactNode;
  onClick?: () => void;
}) {
  return (
    <div className="pc-mine" onClick={onClick}>
      <div className="pc-mine--ribbon">
        <Gamepad2 size={14} aria-hidden="true" /> Yours
        <Markers c={c} />
        <Pending creatureId={c.id} />
        <span className="pc-grow" />
        {children}
      </div>
      <CreatureWrapper
        creature={{ ...c, hitPointsShownToPlayers: true }}
        selectedCreatures={false}
        first={info.first}
        active={info.active}
        focused={false}
        round={round}
        secondsElapsed={getSecondsElapsed(round)}
        playerSession
      />
    </div>
  );
}

// ---------- A: in place ----------

function NameChipA() {
  const s = usePlayerProto();
  const [openState, setOpen] = useState(false);
  // Never asked yet: the popover asks on joining.
  const open = openState || s.displayName === null;
  return (
    <div className="pc-namechip-wrap">
      <button
        type="button"
        className={`pc-namechip ${s.displayName === null ? 'pc-namechip__ask' : ''}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Gamepad2 size={14} aria-hidden="true" />
        {shownAs(s.displayName) ?? 'Your name?'}
        <Pencil size={12} aria-hidden="true" />
      </button>
      {open && (
        <div className="pc-popover" role="dialog" aria-label="Your name">
          <p className="pc-popover--title">What should the Dungeon Master call you?</p>
          <p className="pc-hint">It helps them pick you when they hand out Creatures. Optional.</p>
          <NameForm
            initial={s.displayName ?? ''}
            skip={s.displayName === null ? 'Not now' : undefined}
            onDone={(n) => {
              setDisplayName(n);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

function CardA({ c, info, round }: { c: Creature; info: { active: boolean; first: boolean }; round: number }) {
  const s = usePlayerProto();
  const away = s.status !== 'live';
  return (
    <ControllerContext.Provider value={{ release: releaseControl, away }}>
      <div className={`pc-mine pc-mine__a ${away ? 'pc-mine__away' : ''}`}>
        <div className="pc-mine--ribbon">
          <Gamepad2 size={14} aria-hidden="true" /> Yours
          <Markers c={c} />
          <Pending creatureId={c.id} />
          {away && <span className="pc-tag pc-tag__away">Paused: the Dungeon Master is away</span>}
        </div>
        <fieldset className="pc-fieldset" disabled={away}>
          <CreatureWrapper
            creature={c}
            selectedCreatures={false}
            first={info.first}
            active={info.active}
            focused={false}
            current
            round={round}
            secondsElapsed={getSecondsElapsed(round)}
            creatureManagement={controllerManagement}
          />
        </fieldset>
      </div>
    </ControllerContext.Provider>
  );
}

// ---------- B: dock ----------

function Stepper({
  label,
  value,
  onChange,
  pendingId,
  pendingWhat,
}: {
  label: string;
  value: number | null | undefined;
  onChange: (v: number) => void;
  pendingId: number;
  pendingWhat: string;
}) {
  return (
    <div className="pc-stepper">
      <span className="pc-stepper--label">
        {label} <Pending creatureId={pendingId} what={pendingWhat} />
      </span>
      <div className="pc-row">
        <button type="button" className="pc-round" aria-label={`${label} down`} onClick={() => onChange((value ?? 0) - 1)}>
          <Minus size={16} />
        </button>
        <b className="pc-stepper--value">{value ?? '—'}</b>
        <button type="button" className="pc-round" aria-label={`${label} up`} onClick={() => onChange((value ?? 0) + 1)}>
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}

function EditorB({ c }: { c: Creature }) {
  const s = usePlayerProto();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const away = s.status !== 'live';
  const n = Number(amount);
  const hp = (kind: 'damage' | 'heal') => {
    if (!n) return;
    sendIntent(c.id, 'HP', (b) => (kind === 'damage' ? damageCreature : healCreature)(b, c.id, n));
    setAmount('');
  };
  const has = (text: string) => c.conditions.some((x) => x.text === text);
  const levels = Object.entries(c.totalSpellSlots ?? {}).filter(([, t]) => (t ?? 0) > 0);

  return (
    <div className="pc-editor">
      <div className="pc-editor--hp">
        <div>
          <div className="pc-big">{hpText(c)}</div>
          <Pending creatureId={c.id} what="HP" />
        </div>
        <div className="pc-row">
          <button type="button" className="pc-btn pc-btn__danger" onClick={() => hp('damage')}>
            <Minus size={16} /> Damage
          </button>
          <input
            className="pc-input pc-input__num"
            inputMode="numeric"
            aria-label="Amount"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
          />
          <button type="button" className="pc-btn pc-btn__ok" onClick={() => hp('heal')}>
            <Plus size={16} /> Heal
          </button>
        </div>
      </div>
      <div className="pc-steppers">
        <Stepper label="Temp HP" value={c.temporaryHealthPoints ?? 0} pendingId={c.id} pendingWhat="temp HP"
          onChange={(v) => sendIntent(c.id, 'temp HP', (b) => addTemporaryHealthToCreature(b, c.id, Math.max(0, v)))} />
        <Stepper label="Max HP" value={c.maxHealthPoints} pendingId={c.id} pendingWhat="max HP"
          onChange={(v) => sendIntent(c.id, 'max HP', (b) => addHitPointsToCreature(b, c.id, v))} />
        <Stepper label="AC" value={c.armorClass} pendingId={c.id} pendingWhat="AC"
          onChange={(v) => sendIntent(c.id, 'AC', (b) => addArmorClassToCreature(b, c.id, v))} />
        <Stepper label="Initiative" value={c.initiative} pendingId={c.id} pendingWhat="initiative"
          onChange={(v) => sendIntent(c.id, 'initiative', (b) => addInitiativeToCreature(b, c.id, v))} />
      </div>

      {levels.length > 0 && (
        <section>
          <h4 className="pc-h">Spell slots <Pending creatureId={c.id} what="spell slots" /></h4>
          {levels.map(([level, total]) => {
            const used = c.usedSpellSlots?.[level as SpellLevel] ?? 0;
            return (
              <div className="pc-row pc-slots" key={level}>
                <span className="pc-slots--level">{level}</span>
                {Array.from({ length: total ?? 0 }, (_, i) => (
                  <button
                    type="button"
                    key={i}
                    className={`pc-pip ${i < used ? 'pc-pip__used' : ''}`}
                    aria-label={`${level} slot ${i + 1} ${i < used ? 'used' : 'free'}`}
                    onClick={() =>
                      sendIntent(c.id, 'spell slots', (b) => addUsedSpellSlots(b, c.id, level, i < used ? i : i + 1))
                    }
                  />
                ))}
              </div>
            );
          })}
        </section>
      )}

      <section>
        <h4 className="pc-h">Conditions <Pending creatureId={c.id} what="conditions" /></h4>
        <div className="pc-chips">
          {CONDITIONS.map((text) => (
            <button
              type="button"
              key={text}
              aria-pressed={has(text)}
              className={`pc-cond ${has(text) ? 'pc-cond__on' : ''}`}
              onClick={() =>
                sendIntent(c.id, 'conditions', (b) =>
                  has(text)
                    ? removeNoteFromCreature(b, c.id, { text }, true)
                    : addNoteToCreature(b, c.id, text, true),
                )
              }
            >
              {text}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h4 className="pc-h">Notes <Pending creatureId={c.id} what="notes" /></h4>
        <ul className="pc-notes">
          {c.notes.map((x) => (
            <li key={x.id}>
              {x.text}
              <button type="button" className="pc-x" aria-label={`Remove note ${x.text}`}
                onClick={() => sendIntent(c.id, 'notes', (b) => removeNoteFromCreature(b, c.id, x, false))}>
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
        <form className="pc-row" onSubmit={(e) => {
          e.preventDefault();
          if (!note.trim()) return;
          sendIntent(c.id, 'notes', (b) => addNoteToCreature(b, c.id, note.trim(), false));
          setNote('');
        }}>
          <input className="pc-input" placeholder="Add a note" value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="submit" className="pc-btn">Add</button>
        </form>
      </section>

      <div className="pc-row pc-editor--footer">
        {c.alive ? (
          <button type="button" className="pc-btn" onClick={() => sendIntent(c.id, 'Down', (b) => killCreature(b, c.id))}>Down</button>
        ) : (
          <button type="button" className="pc-btn" onClick={() => sendIntent(c.id, 'Stabilize', (b) => stabilizeCreature(b, c.id))}>Stabilize</button>
        )}
        {s.dm.creatures.find((x) => x.id === c.id)?.alias ? (
          <span className="pc-hint">The Dungeon Master named it: you can&apos;t rename it.</span>
        ) : renaming ? (
          <NameForm initial={c.name} cta="Rename" onDone={(name) => {
            if (name.trim()) sendIntent(c.id, 'name', rename(c.id, name.trim()));
            setRenaming(false);
          }} />
        ) : (
          <button type="button" className="pc-btn" onClick={() => setRenaming(true)}>Rename</button>
        )}
        <span className="pc-grow" />
        {!confirming && (
          <button type="button" className="pc-link pc-link__danger" onClick={() => setConfirming(true)}>
            Release Control…
          </button>
        )}
      </div>
      {confirming && (
        <Confirm name={c.name} away={away} onKeep={() => setConfirming(false)}
          onRelease={() => { releaseControl(c.id); setConfirming(false); }} />
      )}
    </div>
  );
}

function DockB({ selected, onSelect }: { selected: number | null; onSelect: (id: number) => void }) {
  const s = usePlayerProto();
  const [open, setOpen] = useState(true);
  const [editingName, setEditingName] = useState(false);
  const mine = myCreatures(s);
  const current = mine.find((c) => c.id === selected) ?? mine[0];
  const away = s.status !== 'live';

  return (
    <section className={`pc-dock ${away ? 'pc-dock__away' : ''}`} aria-label="Your Creatures">
      <header className="pc-dock--head">
        <button type="button" className="pc-dock--toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Gamepad2 size={16} aria-hidden="true" />
          <b>Your Creatures</b>
          {mine.length > 0 && <span className="pc-count">{mine.length}</span>}
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        <span className="pc-grow" />
        {s.displayName !== null && !editingName && (
          <button type="button" className="pc-link" onClick={() => setEditingName(true)}>
            Playing as {shownAs(s.displayName)} <Pencil size={12} />
          </button>
        )}
      </header>
      {(s.displayName === null || editingName) && (
        <div className="pc-ask">
          <p><b>What should the Dungeon Master call you?</b> It helps them pick you when they hand out Creatures.</p>
          <NameForm initial={s.displayName ?? ''} skip={s.displayName === null ? 'Stay unnamed' : undefined}
            onDone={(n) => { setDisplayName(n); setEditingName(false); }} />
        </div>
      )}
      {open && away && (
        <p className="pc-banner">The Dungeon Master is away: changes won&apos;t reach them until they&apos;re back.</p>
      )}
      {open && mine.length === 0 && (
        <p className="pc-hint pc-pad">You don&apos;t Control any Creatures. The Dungeon Master can give you one.</p>
      )}
      {open && current && (
        <>
          <div className="pc-tabs" role="tablist">
            {mine.map((c) => (
              <button type="button" role="tab" key={c.id} aria-selected={c.id === current.id}
                className="pc-tab" onClick={() => onSelect(c.id)}>
                {!c.shownToPlayers && <EyeOff size={12} aria-label="Hidden from others" />}
                {c.name}
                <small>{c.healthPoints}/{c.maxHealthPoints}</small>
              </button>
            ))}
          </div>
          <div className="pc-pad">
            <Markers c={current} />
            <EditorB key={current.id} c={current} />
          </div>
        </>
      )}
    </section>
  );
}

// ---------- C: sheet ----------

type Draft = {
  name: string;
  hp: number;
  maxHp: number;
  temp: number;
  ac: number;
  init: number;
  conditions: string[];
  notes: { id?: number; text: string }[];
  used: Record<string, number>;
  alive: boolean;
};

function toDraft(c: Creature): Draft {
  return {
    name: c.name,
    hp: c.healthPoints ?? 0,
    maxHp: c.maxHealthPoints ?? 0,
    temp: c.temporaryHealthPoints ?? 0,
    ac: c.armorClass ?? 0,
    init: c.initiative ?? 0,
    conditions: c.conditions.map((x) => x.text),
    notes: c.notes.map(({ id, text }) => ({ id, text })),
    used: { ...(c.usedSpellSlots ?? {}) },
    alive: c.alive,
  };
}

/** One intent per field that changed. */
function sendDraft(c: Creature, d: Draft, hasAlias: boolean) {
  const o = toDraft(c);
  const id = c.id;
  if (!hasAlias && d.name.trim() && d.name !== o.name) sendIntent(id, 'name', rename(id, d.name.trim()));
  if (d.maxHp !== o.maxHp) sendIntent(id, 'max HP', (b) => addHitPointsToCreature(b, id, d.maxHp));
  if (d.hp !== o.hp)
    sendIntent(id, 'HP', (b) => (d.hp < o.hp ? damageCreature(b, id, o.hp - d.hp) : healCreature(b, id, d.hp - o.hp)));
  if (d.temp !== o.temp) sendIntent(id, 'temp HP', (b) => addTemporaryHealthToCreature(b, id, d.temp));
  if (d.ac !== o.ac) sendIntent(id, 'AC', (b) => addArmorClassToCreature(b, id, d.ac));
  if (d.init !== o.init) sendIntent(id, 'initiative', (b) => addInitiativeToCreature(b, id, d.init));
  for (const text of d.conditions.filter((t) => !o.conditions.includes(t)))
    sendIntent(id, 'conditions', (b) => addNoteToCreature(b, id, text, true));
  for (const text of o.conditions.filter((t) => !d.conditions.includes(t)))
    sendIntent(id, 'conditions', (b) => removeNoteFromCreature(b, id, { text }, true));
  for (const n of o.notes.filter((x) => !d.notes.some((y) => y.id === x.id)))
    sendIntent(id, 'notes', (b) => removeNoteFromCreature(b, id, n, false));
  for (const n of d.notes.filter((x) => x.id === undefined && x.text.trim()))
    sendIntent(id, 'notes', (b) => addNoteToCreature(b, id, n.text.trim(), false));
  for (const [level, used] of Object.entries(d.used))
    if (used !== (o.used[level] ?? 0)) sendIntent(id, 'spell slots', (b) => addUsedSpellSlots(b, id, level, used));
  if (d.alive !== o.alive) sendIntent(id, d.alive ? 'Stabilize' : 'Down', (b) => (d.alive ? stabilizeCreature : killCreature)(b, id));
}

function NumField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="pc-field">
      <span>{label}</span>
      <input className="pc-input pc-input__num" inputMode="numeric" value={value}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '')) || 0)} />
    </label>
  );
}

function SheetC({ id, onClose }: { id: number; onClose: () => void }) {
  const s = usePlayerProto();
  const c = myCreatures(s).find((x) => x.id === id);
  const hasAlias = !!s.dm.creatures.find((x) => x.id === id)?.alias;
  const [draft, setDraft] = useState<Draft | null>(c ? toDraft(c) : null);
  const [base, setBase] = useState(c ? JSON.stringify(toDraft(c)) : '');
  const [confirming, setConfirming] = useState(false);
  const [sent, setSent] = useState(false);
  const away = s.status !== 'live';
  const pending = (s.pending[id] ?? []).length > 0;

  // A new Shared Battle: follow it unless the Player has unsent edits.
  const latest = c ? JSON.stringify(toDraft(c)) : '';
  if (c && draft && latest !== base) {
    const dirtyNow = JSON.stringify(draft) !== base;
    setBase(latest);
    if (!dirtyNow) setDraft(toDraft(c));
  }

  if (!c || !draft) {
    return (
      <div className="pc-sheet-backdrop" onClick={onClose}>
        <div className="pc-sheet" role="dialog" aria-label="No longer yours">
          <p className="pc-pad">You no longer Control this Creature.</p>
          <button type="button" className="pc-btn" onClick={onClose}>Close</button>
        </div>
      </div>
    );
  }
  const dirty = JSON.stringify(draft) !== base;
  const up = (p: Partial<Draft>) => { setDraft({ ...draft, ...p }); setSent(false); };
  const levels = Object.entries(c.totalSpellSlots ?? {}).filter(([, t]) => (t ?? 0) > 0);

  return (
    <div className="pc-sheet-backdrop" onClick={onClose}>
      <div className="pc-sheet" role="dialog" aria-label={`Edit ${c.name}`} onClick={(e) => e.stopPropagation()}>
        <header className="pc-sheet--head">
          <div>
            <h3>{c.name}</h3>
            <Markers c={c} />
          </div>
          <button type="button" className="pc-x" aria-label="Close" onClick={onClose}><X size={18} /></button>
        </header>
        <div className="pc-sheet--body">
          <label className="pc-field pc-field__wide">
            <span>Name</span>
            <input className="pc-input" value={draft.name} disabled={hasAlias} onChange={(e) => up({ name: e.target.value })} />
            {hasAlias && <small className="pc-hint">The Dungeon Master named it: you can&apos;t rename it.</small>}
          </label>
          <div className="pc-grid">
            <NumField label="HP" value={draft.hp} onChange={(v) => up({ hp: Math.min(v, draft.maxHp) })} />
            <NumField label="Max HP" value={draft.maxHp} onChange={(v) => up({ maxHp: v })} />
            <NumField label="Temp HP" value={draft.temp} onChange={(v) => up({ temp: v })} />
            <NumField label="AC" value={draft.ac} onChange={(v) => up({ ac: v })} />
            <NumField label="Initiative" value={draft.init} onChange={(v) => up({ init: v })} />
            <label className="pc-field">
              <span>State</span>
              <select className="pc-input" value={draft.alive ? 'up' : 'down'} onChange={(e) => up({ alive: e.target.value === 'up' })}>
                <option value="up">Up</option>
                <option value="down">Down</option>
              </select>
            </label>
          </div>
          {levels.length > 0 && (
            <fieldset className="pc-fs">
              <legend>Spell slots used</legend>
              {levels.map(([level, total]) => (
                <label key={level} className="pc-row">
                  <span className="pc-slots--level">{level}</span>
                  <input type="range" min={0} max={total} value={draft.used[level] ?? 0}
                    onChange={(e) => up({ used: { ...draft.used, [level]: Number(e.target.value) } })} />
                  <span>{draft.used[level] ?? 0}/{total}</span>
                </label>
              ))}
            </fieldset>
          )}
          <fieldset className="pc-fs">
            <legend>Conditions</legend>
            <div className="pc-checks">
              {CONDITIONS.map((t) => (
                <label key={t}>
                  <input type="checkbox" checked={draft.conditions.includes(t)}
                    onChange={(e) => up({ conditions: e.target.checked ? [...draft.conditions, t] : draft.conditions.filter((x) => x !== t) })} />
                  {t}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="pc-fs">
            <legend>Notes</legend>
            {draft.notes.map((n, i) => (
              <div className="pc-row" key={n.id ?? `new${i}`}>
                <input className="pc-input" value={n.text} disabled={n.id !== undefined}
                  onChange={(e) => up({ notes: draft.notes.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} />
                <button type="button" className="pc-x" aria-label="Remove note" onClick={() => up({ notes: draft.notes.filter((_, j) => j !== i) })}><X size={14} /></button>
              </div>
            ))}
            <button type="button" className="pc-link" onClick={() => up({ notes: [...draft.notes, { text: '' }] })}>+ Add a note</button>
          </fieldset>
        </div>
        <footer className="pc-sheet--foot">
          {confirming ? (
            <Confirm name={c.name} away={away} onKeep={() => setConfirming(false)}
              onRelease={() => { releaseControl(c.id); onClose(); }} />
          ) : (
            <>
              <button type="button" className="pc-link pc-link__danger" onClick={() => setConfirming(true)}>Release Control…</button>
              <span className="pc-grow" />
              {away && dirty && <span className="pc-hint">The Dungeon Master is away. Your changes wait here until they&apos;re back.</span>}
              {pending && <Pending creatureId={c.id} />}
              {!pending && sent && !dirty && <span className="pc-hint">Sent ✓</span>}
              <button type="button" className="pc-btn" disabled={!dirty} onClick={() => setDraft(toDraft(c))}>Undo</button>
              <button type="button" className="pc-btn pc-btn__primary" disabled={!dirty || away}
                onClick={() => { sendDraft(c, draft, hasAlias); setSent(true); }}>
                Send to the DM
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}

function JoinModalC() {
  const s = usePlayerProto();
  if (s.displayName !== null) return null;
  return (
    <div className="pc-sheet-backdrop pc-center">
      <div className="pc-modal" role="dialog" aria-label="Join the battle">
        <h3>Join the battle</h3>
        <p className="pc-hint">Your name helps the Dungeon Master pick you when they hand out Creatures. It&apos;s optional.</p>
        <NameForm initial="" cta="Join" skip="Join without a name" onDone={setDisplayName} />
      </div>
    </div>
  );
}

function PlayingAsC() {
  const s = usePlayerProto();
  const [editing, setEditing] = useState(false);
  if (s.displayName === null) return null;
  const n = myCreatures(s).length;
  return (
    <p className="pc-playing-as">
      {editing ? (
        <NameForm initial={s.displayName} onDone={(v) => { setDisplayName(v); setEditing(false); }} />
      ) : (
        <>
          Playing as <b>{shownAs(s.displayName)}</b>
          <button type="button" className="pc-link" onClick={() => setEditing(true)}>Change</button>
          <span className="pc-hint"> · {n ? `You Control ${n}: tap Edit on your cards` : 'You Control no Creatures'}</span>
        </>
      )}
    </p>
  );
}

// ---------- the page ----------

export default function PrototypePlayer() {
  const s = usePlayerProto();
  const battle = playerBattle(s);
  const [selectedB, setSelectedB] = useState<number | null>(null);
  const [sheet, setSheet] = useState<number | null>(null);
  const dock = useRef<HTMLDivElement>(null);
  const mine = new Map(myCreatures(s).map((c) => [c.id, c]));

  const renderCard = (creature: DisplayedCreature, info: { active: boolean; next: boolean; first: boolean }) => {
    const c = mine.get(creature.id);
    if (!c) return null;
    if (s.variant === 'A') return <CardA c={c} info={info} round={battle.round} />;
    if (s.variant === 'B')
      return (
        <MyReadOnlyCard c={c} info={info} round={battle.round}>
          <button type="button" className="pc-link" onClick={() => {
            setSelectedB(c.id);
            dock.current?.scrollIntoView({ behavior: 'smooth' });
          }}>Edit above</button>
        </MyReadOnlyCard>
      );
    return (
      <MyReadOnlyCard c={c} info={info} round={battle.round}>
        <button type="button" className="pc-btn pc-btn__primary pc-btn__sm" onClick={() => setSheet(c.id)}>
          <Pencil size={14} aria-hidden="true" /> Edit
        </button>
      </MyReadOnlyCard>
    );
  };

  return (
    <>
      <PlayerApp
        battleId="tide-cove-42"
        link={null}
        status={s.status}
        battle={battle as unknown as SharedBattle}
        onRetry={null}
        proto={{
          toolbar: s.variant === 'A' ? <NameChipA /> : undefined,
          belowNow:
            s.variant === 'B' ? (
              <div ref={dock}><DockB selected={selectedB} onSelect={setSelectedB} /></div>
            ) : s.variant === 'C' ? (
              <PlayingAsC />
            ) : undefined,
          renderCard,
        }}
      />
      {s.variant === 'C' && <JoinModalC />}
      {s.variant === 'C' && sheet !== null && <SheetC id={sheet} onClose={() => setSheet(null)} />}
      <Toasts />
      <Switcher />
    </>
  );
}

function Toasts() {
  const s = usePlayerProto();
  return (
    <div className="pc-toasts" aria-live="polite">
      {s.toasts.map((t) => (
        <div key={t.key} className={`pc-toast pc-toast__${t.tone}`}>
          {t.text}
          <button type="button" className="pc-x" aria-label="Dismiss" onClick={() => dismissToast(t.key)}><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}

function Switcher() {
  const s = usePlayerProto();
  const [showState, setShowState] = useState(false);
  const i = VARIANTS.indexOf(s.variant);
  const step = (d: number) => setVariant(VARIANTS[(i + d + VARIANTS.length) % VARIANTS.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
      if (e.key === 'ArrowLeft' && e.altKey) step(-1);
      if (e.key === 'ArrowRight' && e.altKey) step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  if (!active) return null;
  const owns = (name: string) => {
    const c = s.dm.creatures.find((x) => x.name === name);
    return !!c && isMine(c.id, s);
  };
  return (
    <>
      {showState && <pre className="pc-state">{JSON.stringify(stateSummary(s), null, 2)}</pre>}
      <div className="proto-switcher" role="toolbar" aria-label="Prototype switcher">
        <button type="button" onClick={() => step(-1)} aria-label="Previous variant" title="Alt+←"><ChevronLeft size={16} /></button>
        <span className="proto-switcher--label">{s.variant} ({VARIANT_NAMES[s.variant]})</span>
        <button type="button" onClick={() => step(1)} aria-label="Next variant" title="Alt+→"><ChevronRight size={16} /></button>
        <span className="proto-switcher--sep" />
        <button type="button" onClick={dmToggleAway}>{s.status === 'live' ? 'DM away' : 'DM back'}</button>
        <button type="button" onClick={dmNextTurn}>Next turn</button>
        <button type="button" onClick={dmDamageAria}>DM hits Aria</button>
        <button type="button" onClick={() => dmToggleControl('Ogre')}>{owns('Ogre') ? 'Revoke Ogre' : 'Grant Ogre'}</button>
        <button type="button" onClick={() => dmToggleControl('Dire Wolf')}>{owns('Dire Wolf') ? 'Revoke Wolf' : 'Grant Wolf'}</button>
        <button type="button" onClick={resetName}>Forget name</button>
        <button type="button" onClick={() => setLatency(s.latencyMs === 700 ? 2500 : 700)}>{s.latencyMs}ms</button>
        <button type="button" onClick={() => setShowState((v) => !v)}>{showState ? 'Hide state' : 'State'}</button>
      </div>
    </>
  );
}
