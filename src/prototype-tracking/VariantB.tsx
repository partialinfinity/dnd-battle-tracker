// PROTOTYPE (#158), throwaway. B: the card only tracks. Everything else is in the
// Creature's spellbook, a dialog with the list beside the chosen entry.
import { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, Trash2, X } from 'lucide-react';
import { actions, useView, type Entry, type Kind, type Tracking } from './store';
import {
  Details,
  KIND_LABEL,
  LegendaryCounters,
  NoteField,
  Search,
  UndoBar,
  usageLabel,
  UsageFields,
} from './shared';
import Rows from './Rows';

function Book({
  id,
  t,
  creatureName,
  selected,
  select,
  close,
}: {
  id: number;
  t: Tracking;
  creatureName: string;
  selected: string | null;
  select: (entryId: string | null) => void;
  close: () => void;
}) {
  const { controller } = useView();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const entry = t.entries.find((e) => e.id === selected);
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <dialog
      ref={dialog}
      className={entry ? 'pa-book pa-book__reading' : 'pa-book'}
      aria-label={`${creatureName}: spells and abilities`}
      onClose={close}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === dialog.current) close();
      }}
    >
      <header>
        <b>{creatureName}: spells and abilities</b>
        <button type="button" className="pa-icon" aria-label="Close" onClick={close}>
          <X size={18} />
        </button>
      </header>
      <div className="pa-book--list">
        <Search
          id={id}
          creatureName={creatureName}
          onPick={(draft) => select(actions.add(id, draft))}
        />
        {(Object.keys(KIND_LABEL) as Kind[])
          .filter((k) => !(controller && k === 'legendary'))
          .map((kind) => {
            const list = t.entries.filter((e) => e.kind === kind);
            return (
              list.length > 0 && (
                <section key={kind}>
                  <h3>{KIND_LABEL[kind]}</h3>
                  {list.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      className="pa-item"
                      aria-current={e.id === selected}
                      onClick={() => select(e.id)}
                    >
                      <span>
                        {e.name}
                        {e.spells && <small> {e.spells.join(', ')}</small>}
                      </span>
                      <small>
                        {kind === 'atWill' ? '' : usageLabel(e).replace('Legendary Action, ', '')}
                      </small>
                    </button>
                  ))}
                </section>
              )
            );
          })}
        {!controller && (
          <section>
            <h3>Legendary</h3>
            <LegendaryCounters id={id} t={t} />
          </section>
        )}
        <UndoBar id={id} t={t} />
      </div>
      <div className="pa-book--entry">
        {entry ? (
          <>
            <button type="button" className="pt-quiet pa-back" onClick={() => select(null)}>
              <ChevronLeft size={14} /> All
            </button>
            <h2>{entry.name}</h2>
            <UsageFields t={t} draft={entry} onChange={(d) => actions.change(id, entry.id, d)} />
            <NoteField
              value={entry.note}
              onChange={(note) => actions.change(id, entry.id, { ...entry, note })}
            />
            <Details entry={entry} note={false} />
            <button
              type="button"
              className="pt-quiet"
              onClick={() => {
                actions.remove(id, entry.id);
                select(null);
              }}
            >
              <Trash2 size={14} /> Remove
            </button>
          </>
        ) : (
          <p className="pa-muted">Choose an entry to read or change it, or search to add one.</p>
        )}
      </div>
    </dialog>
  );
}

export default function VariantB({
  id,
  t,
  creatureName,
}: {
  id: number;
  t: Tracking;
  creatureName: string;
}) {
  const [open, setOpen] = useState(false);
  const [selected, select] = useState<string | null>(null);
  const openAt = (entryId: string | null) => {
    select(entryId);
    setOpen(true);
  };
  const name = (e: Entry, spell?: string) => (
    <button type="button" className="pa-name" title={e.detail} onClick={() => openAt(e.id)}>
      {spell ?? e.name}
    </button>
  );
  return (
    <div className="pt-a">
      <Rows id={id} t={t} name={name} />
      <button type="button" className="pt-chip pa-open" onClick={() => openAt(null)}>
        <BookOpen size={14} /> Spells and abilities ({t.entries.length})
      </button>
      {open && (
        <Book
          id={id}
          t={t}
          creatureName={creatureName}
          selected={selected}
          select={select}
          close={() => setOpen(false)}
        />
      )}
    </div>
  );
}
