// PROTOTYPE (#158), throwaway. A: add in the row it belongs to; read in a popover
// that previews on hover and pins on click, tap or Enter.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2, X } from 'lucide-react';
import { actions, useView, type Draft, type Entry, type Kind, type Tracking } from './store';
import {
  Details,
  KIND_LABEL,
  NoteField,
  Search,
  UndoBar,
  usageLabel,
  UsageFields,
  Num,
} from './shared';
import Rows from './Rows';

type Open = { key: string; entryId: string; spell?: string; rect: DOMRect; pinned: boolean };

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
  const [adding, setAdding] = useState<Kind | null>(null);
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
      if (!popover.current?.contains(target) && !target.closest('.pa-name')) {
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

  const name = (e: Entry, spell?: string) => {
    const key = `${e.id}:${spell ?? ''}`;
    const at = (el: Element, pinned: boolean) => ({
      key,
      entryId: e.id,
      spell,
      rect: el.getBoundingClientRect(),
      pinned,
    });
    return (
      <button
        type="button"
        className="pa-name"
        aria-expanded={open?.key === key}
        onPointerEnter={(ev) =>
          ev.pointerType === 'mouse' && hover(at(ev.currentTarget, false), 300)
        }
        onPointerLeave={(ev) => ev.pointerType === 'mouse' && hover(null, 250)}
        onClick={(ev) => {
          window.clearTimeout(timer.current);
          if (open?.key === key && open.pinned) close();
          else {
            setEditing(false);
            setOpen(at(ev.currentTarget, true));
          }
        }}
      >
        {spell ?? e.name}
      </button>
    );
  };

  const start = (kind: Kind) => {
    setDraft(null);
    setAdding(adding === kind ? null : kind);
  };
  const done = () => {
    setAdding(null);
    setDraft(null);
  };

  const panel = (kind: Kind) =>
    adding === kind && (
      <div className="pa-panel">
        <div className="pa-panel--head">
          <b>Add: {KIND_LABEL[kind]}</b>
          <button type="button" className="pa-icon" aria-label="Close" onClick={done}>
            <X size={16} />
          </button>
        </div>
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
      </div>
    );

  const plus = (kind: Kind | 'resistance') =>
    kind === 'resistance' ? (
      <Num
        label=""
        value={t.resistance!.total}
        min={0}
        onChange={(n) => actions.setResistance(id, n)}
      />
    ) : (
      <button
        type="button"
        className="pa-icon"
        aria-label={`Add ${KIND_LABEL[kind]}`}
        onClick={() => start(kind)}
      >
        <Plus size={16} />
      </button>
    );

  const present = new Set(t.entries.map((e) => e.kind));
  if (Object.keys(t.slots).length) present.add('slot');
  const missing = (Object.keys(KIND_LABEL) as Kind[]).filter(
    (k) => !present.has(k) && !(controller && k === 'legendary'),
  );
  const entry = open && t.entries.find((e) => e.id === open.entryId);

  return (
    <div className="pt-a">
      <Rows
        id={id}
        t={t}
        name={name}
        slotNames
        end={plus}
        after={(k) => k !== 'resistance' && panel(k)}
      />
      {(missing.length > 0 || (!controller && !t.resistance)) && (
        <div className="pa-missing">
          {missing.map((k) => (
            <button key={k} type="button" className="pt-chip" onClick={() => start(k)}>
              <Plus size={14} /> {KIND_LABEL[k]}
            </button>
          ))}
          {!controller && !t.resistance && (
            <button type="button" className="pt-chip" onClick={() => actions.setResistance(id, 3)}>
              <Plus size={14} /> Legendary Resistance
            </button>
          )}
        </div>
      )}
      {missing.map((k) => (
        <div key={k}>{panel(k)}</div>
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
            {open.pinned ? (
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
            ) : (
              <p className="pa-muted">Click to keep open, change or remove.</p>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
