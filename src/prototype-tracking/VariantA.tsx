// PROTOTYPE (#158), throwaway. A: a name uses the spell or ability; the ⓘ beside
// it opens its details, to change or remove. Each row's control sits by its label.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Hourglass, Info, Pencil, Plus, Trash2, X } from 'lucide-react';
import { maxSpellSlots } from '../domain/spellcasting';
import type { SpellLevel } from '../domain/types';
import {
  actions,
  LEVELS,
  useView,
  type Draft,
  type Entry,
  type Kind,
  type Tracking,
} from './store';
import {
  Details,
  KIND_LABEL,
  limitLabel,
  NoteField,
  Num,
  Search,
  UndoBar,
  usageLabel,
  UsageFields,
} from './shared';
import { Pips } from './Rows';

type Open = { key: string; entryId: string; spell?: string; rect: DOMRect; pinned: boolean };
type Panel = Kind | 'resistance' | 'choose';

export default function VariantA({
  id,
  t,
  creatureName,
}: {
  id: number;
  t: Tracking;
  creatureName: string;
}) {
  const { controller } = useView();
  const [open, setOpen] = useState<Open | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState(false);
  const timer = useRef<number>(0);
  const popover = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const close = () => {
    opener.current?.focus();
    setOpen(null);
    setEditing(false);
  };
  useEffect(() => {
    if (!open?.pinned) return undefined;
    const down = (e: PointerEvent) => {
      const target = e.target as Element;
      if (!popover.current?.contains(target) && !target.closest('.pa-chip')) {
        opener.current = null;
        close();
      }
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('pointerdown', down);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('keydown', key);
    };
  }, [open?.pinned]);

  // The popover sits at the end of the page, so keyboard focus is moved into it.
  useEffect(() => {
    if (!open?.pinned) return;
    opener.current = document.activeElement as HTMLElement;
    popover.current?.focus();
  }, [open?.key, open?.pinned]);

  const hover = (next: Open | null, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen((now) => (now?.pinned ? now : next)), delay);
  };

  const remaining = t.pool ? t.pool.total - t.pool.used : 0;

  /** What using it spends; null when there is nothing to spend. */
  const use = (e: Entry, spell: string) => {
    if (e.kind === 'slot') {
      const count = t.slots[e.level!];
      return {
        spent: count.used >= count.total,
        hint: `uses a ${e.level}-level slot`,
        run: () => actions.cast(id, e.id),
      };
    }
    if (e.kind === 'limited') {
      return {
        spent: e.used! >= e.max!,
        hint: `uses 1 of ${limitLabel(e)}`,
        run: () => actions.spend(id, e.id, spell),
      };
    }
    if (e.kind === 'legendary') {
      return {
        spent: e.cost! > remaining,
        hint: `costs ${e.cost}`,
        run: () => actions.act(id, e.id),
      };
    }
    return null;
  };

  const chip = (e: Entry, spell?: string) => {
    const label = spell ?? e.name;
    const key = `${e.id}:${spell ?? ''}`;
    const at = (el: Element, pinned: boolean) => ({
      key,
      entryId: e.id,
      spell,
      rect: el.getBoundingClientRect(),
      pinned,
    });
    const read = (el: Element) => {
      window.clearTimeout(timer.current);
      if (open?.key === key && open.pinned) close();
      else {
        setEditing(false);
        setOpen(at(el, true));
      }
    };
    const spend = use(e, label);
    return (
      // eslint-disable-next-line jsx-a11y/no-static-element-interactions
      <span
        key={key}
        className={spend?.spent ? 'pa-chip pa-chip__spent' : 'pa-chip'}
        onPointerEnter={(ev) =>
          ev.pointerType === 'mouse' && hover(at(ev.currentTarget, false), 500)
        }
        onPointerLeave={(ev) => ev.pointerType === 'mouse' && hover(null, 250)}
      >
        <button
          type="button"
          className="pa-chip--use"
          disabled={spend?.spent}
          title={spend ? undefined : 'At will: nothing to use up'}
          aria-label={spend ? `Use ${label}: ${spend.hint}` : `${label}, at will: details`}
          onClick={(ev) => {
            if (!spend) return read(ev.currentTarget.parentElement!);
            hover(null, 0);
            spend.run();
          }}
        >
          {label}
          {e.kind === 'legendary' && <span className="pt-cost">{e.cost}</span>}
        </button>
        {spend && (
          <button
            type="button"
            className="pa-chip--info"
            aria-label={`${label}: details`}
            aria-expanded={open?.key === key && open.pinned}
            onClick={(ev) => read(ev.currentTarget.parentElement!)}
          >
            <Info size={15} aria-hidden="true" />
          </button>
        )}
      </span>
    );
  };

  const toggle = (next: Panel) => {
    setDraft(null);
    setPanel(panel === next ? null : next);
  };
  const done = () => {
    setPanel(null);
    setDraft(null);
  };

  const adder = (kind: Kind) => (
    <>
      {draft ? (
        <>
          <b>{draft.name}</b>
          <UsageFields t={t} draft={draft} onChange={setDraft} fixedKind />
          <NoteField value={draft.note} onChange={(note) => setDraft({ ...draft, note })} />
          <button
            type="button"
            className="pt-go"
            onClick={() => {
              actions.add(id, draft);
              done();
            }}
          >
            Add {draft.name}
          </button>
        </>
      ) : (
        <Search
          id={id}
          creatureName={creatureName}
          kind={kind}
          autoFocus
          placeholder={
            kind === 'atWill' || kind === 'slot' ? 'Spell name…' : 'Spell or ability name…'
          }
          onPick={(picked) => {
            // At will needs nothing more, so it goes straight on.
            if (kind === 'atWill') {
              actions.add(id, picked);
              done();
            } else setDraft(picked);
          }}
        />
      )}
      {kind === 'slot' && !draft && (
        <div className="pa-usage" role="group" aria-label="Slots per level">
          <span className="pa-muted">Slots per level</span>
          {LEVELS.map((level) => (
            <Num
              key={level}
              label={level}
              value={t.slots[level]?.total ?? 0}
              // A level with spells keeps at least one slot.
              min={t.entries.some((e) => e.kind === 'slot' && e.level === level) ? 1 : 0}
              max={maxSpellSlots[level as SpellLevel]}
              onChange={(n) => actions.setSlots(id, level, n)}
            />
          ))}
        </div>
      )}
      {kind === 'legendary' && t.pool && !draft && (
        <Num label="Pool size" value={t.pool.total} onChange={(n) => actions.setPool(id, n)} />
      )}
    </>
  );

  const drawer = (which: Panel, title: string, body: ReactNode) =>
    panel === which && (
      <div className="pa-panel">
        <div className="pa-panel--head">
          <b>{title}</b>
          <button type="button" className="pa-icon" aria-label="Close" onClick={done}>
            <X size={16} />
          </button>
        </div>
        {body}
      </div>
    );

  const row = (which: Kind | 'resistance', label: string, children: ReactNode) => (
    <>
      <div className="pt-row">
        <span className="pt-row--label pa-label">
          {label}
          <button
            type="button"
            className="pa-rowtool"
            aria-expanded={panel === which}
            aria-label={
              which === 'resistance' ? 'Change Legendary Resistance' : `Add ${KIND_LABEL[which]}`
            }
            onClick={() => toggle(which)}
          >
            {which === 'resistance' ? <Pencil size={13} /> : <Plus size={15} />}
          </button>
        </span>
        <div className="pt-row--body">{children}</div>
      </div>
      {which === 'resistance'
        ? drawer(
            which,
            'Legendary Resistance',
            <Num
              label="Uses per day (0 removes it)"
              value={t.resistance?.total ?? 0}
              min={0}
              onChange={(n) => actions.setResistance(id, n)}
            />,
          )
        : drawer(which, `Add: ${KIND_LABEL[which]}`, adder(which))}
    </>
  );

  const of = (kind: Kind) => t.entries.filter((e) => e.kind === kind);
  const levels = Object.keys(t.slots).sort();
  const present = new Set(t.entries.map((e) => e.kind));
  if (levels.length) present.add('slot');
  const missing = (Object.keys(KIND_LABEL) as Kind[]).filter(
    (k) => !present.has(k) && !(controller && k === 'legendary'),
  );
  const noResistance = !controller && !t.resistance;
  const entry = open && t.entries.find((e) => e.id === open.entryId);

  return (
    <div
      className="pt-a pa-compact"
      style={{ '--dots': Math.max(0, ...levels.map((l) => t.slots[l].total)) } as CSSProperties}
    >
      {t.prompts.map((entryId) => {
        const e = t.entries.find((x) => x.id === entryId);
        return (
          e && (
            <div key={entryId} className="pt-prompt" role="status">
              <Hourglass size={16} aria-hidden="true" />
              <span>
                <b>{e.name}</b> is spent ({limitLabel(e)})
              </span>
              <button type="button" className="pt-go" onClick={() => actions.roll(id, entryId)}>
                Roll d6
              </button>
              <button
                type="button"
                className="pt-quiet"
                onClick={() => actions.dismissPrompt(id, entryId)}
              >
                Not now
              </button>
            </div>
          )
        );
      })}
      {t.lastRoll && <p className="pt-roll">{t.lastRoll}</p>}
      {!controller && (t.pool || t.resistance) && (
        <div className={t.cue ? 'pt-legend pt-legend__cue' : 'pt-legend'}>
          {t.pool &&
            row(
              'legendary',
              'Legendary',
              <>
                <Pips
                  {...t.pool}
                  shape="crown"
                  label="Legendary Action use"
                  onStep={(by) => actions.pool(id, by)}
                />
                {of('legendary').map((e) => chip(e))}
              </>,
            )}
          {t.resistance &&
            row(
              'resistance',
              'Resistance',
              <Pips
                {...t.resistance}
                shape="shield"
                label="Legendary Resistance"
                onStep={(by) => actions.resistance(id, by)}
              />,
            )}
          {t.cue && (
            <p className="pt-cue-text">
              When {t.cue}&rsquo;s turn ends: Legendary Action?{' '}
              <button type="button" className="pt-quiet" onClick={() => actions.dismissCue(id)}>
                Skip
              </button>
            </p>
          )}
        </div>
      )}
      {levels.length > 0 &&
        row(
          'slot',
          'Slots',
          levels.map((level) => (
            <span key={level} className="pa-level">
              <small>{level}</small>
              <Pips
                {...t.slots[level]}
                shape="dot"
                label={`${level}-level slot`}
                onStep={(by) => actions.slot(id, level, by)}
              />
              <span className="pa-level--spells">
                {of('slot')
                  .filter((e) => e.level === level)
                  .map((e) => chip(e))}
              </span>
            </span>
          )),
        )}
      {of('limited').length > 0 &&
        row(
          'limited',
          'Limited',
          of('limited').map((e) => (
            <span key={e.id} className="pt-group pa-limited">
              {e.spells ? <span>{e.name}:</span> : chip(e)}
              <Pips
                total={e.max!}
                used={e.used!}
                shape="diamond"
                label={e.name}
                onStep={(by) => actions.uses(id, e.id, by)}
              />
              <small>{limitLabel(e)}</small>
              {e.spells?.map((s) => chip(e, s))}
            </span>
          )),
        )}
      {of('atWill').length > 0 &&
        row(
          'atWill',
          'At will',
          of('atWill').map((e) => chip(e)),
        )}

      {(missing.length > 0 || noResistance) && (
        <button type="button" className="pt-quiet pa-open" onClick={() => toggle('choose')}>
          <Plus size={14} /> Add another kind
        </button>
      )}
      {drawer(
        'choose',
        'Add',
        <div className="pa-missing">
          {missing.map((k) => (
            <button key={k} type="button" className="pt-chip" onClick={() => toggle(k)}>
              {KIND_LABEL[k]}
            </button>
          ))}
          {noResistance && (
            <button
              type="button"
              className="pt-chip"
              onClick={() => {
                actions.setResistance(id, 3);
                done();
              }}
            >
              Legendary Resistance
            </button>
          )}
        </div>,
      )}
      {missing.map((k) => (
        <div key={k}>{drawer(k, `Add: ${KIND_LABEL[k]}`, adder(k))}</div>
      ))}
      <UndoBar id={id} t={t} />

      {open &&
        entry &&
        createPortal(
          // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
          <div
            ref={popover}
            role="dialog"
            tabIndex={-1}
            aria-label={open.spell ?? entry.name}
            className="pa-popover"
            style={{
              left: Math.max(8, Math.min(open.rect.left, window.innerWidth - 368)),
              ...(open.rect.top > window.innerHeight / 2
                ? { bottom: window.innerHeight - open.rect.top + 6 }
                : { top: open.rect.bottom + 6 }),
            }}
            onClick={(e) => e.stopPropagation()}
            onPointerEnter={() => window.clearTimeout(timer.current)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && hover(null, 250)}
          >
            <div className="pa-panel--head">
              <span>
                <b>{open.spell ?? entry.name}</b>{' '}
                <small className="pa-muted">{usageLabel(entry)}</small>
              </span>
              {open.pinned && (
                <button type="button" className="pa-icon" aria-label="Close" onClick={close}>
                  <X size={16} />
                </button>
              )}
            </div>
            {editing ? (
              <>
                <UsageFields
                  t={t}
                  draft={entry}
                  onChange={(d) => actions.change(id, entry.id, d)}
                />
                <NoteField
                  value={entry.note}
                  onChange={(note) => actions.change(id, entry.id, { ...entry, note })}
                />
              </>
            ) : (
              <Details
                entry={
                  open.spell
                    ? { ...entry, spells: undefined, detail: undefined, name: open.spell }
                    : entry
                }
              />
            )}
            {open.pinned && (
              <div className="pa-panel--foot">
                <button type="button" className="pt-quiet" onClick={() => setEditing(!editing)}>
                  {editing ? 'Done' : 'Change'}
                </button>
                <button
                  type="button"
                  className="pt-quiet"
                  onClick={() => {
                    actions.remove(id, entry.id, open.spell);
                    close();
                  }}
                >
                  <Trash2 size={14} /> Remove
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
