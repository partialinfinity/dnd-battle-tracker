// PROTOTYPE (#158), throwaway. C: nothing floats. A name opens its details under
// its row, and one search at the foot of the card previews a result before adding.
import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { actions, useView, type Draft, type Entry, type Kind, type Tracking } from './store';
import {
  Details,
  LegendaryCounters,
  NoteField,
  Search,
  UndoBar,
  usageLabel,
  UsageFields,
} from './shared';
import Rows from './Rows';

export default function VariantC({
  id,
  t,
  creatureName,
}: {
  id: number;
  t: Tracking;
  creatureName: string;
}) {
  const { controller } = useView();
  const [open, setOpen] = useState<{ entryId: string; spell?: string } | null>(null);
  const [changing, setChanging] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [searching, setSearching] = useState(false);
  const entry = open && t.entries.find((e) => e.id === open.entryId);

  const name = (e: Entry, spell?: string) => {
    const expanded = open?.entryId === e.id && open.spell === spell;
    return (
      <button
        type="button"
        className="pa-name"
        aria-expanded={expanded}
        onClick={() => {
          setChanging(false);
          setOpen(expanded ? null : { entryId: e.id, spell });
        }}
      >
        {spell ?? e.name}
      </button>
    );
  };

  const after = (kind: Kind | 'resistance') =>
    entry &&
    entry.kind === kind && (
      <div className="pa-panel">
        <div className="pa-panel--head">
          <span>
            <b>{open.spell ?? entry.name}</b>{' '}
            <small className="pa-muted">{usageLabel(entry)}</small>
          </span>
          <button
            type="button"
            className="pa-icon"
            aria-label="Close"
            onClick={() => setOpen(null)}
          >
            <X size={16} />
          </button>
        </div>
        {changing ? (
          <>
            <UsageFields t={t} draft={entry} onChange={(d) => actions.change(id, entry.id, d)} />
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
        <div className="pa-panel--foot">
          <button type="button" className="pt-quiet" onClick={() => setChanging(!changing)}>
            {changing ? 'Done' : 'Change'}
          </button>
          <button
            type="button"
            className="pt-quiet"
            onClick={() => {
              actions.remove(id, entry.id, open.spell);
              setOpen(null);
            }}
          >
            <Trash2 size={14} /> Remove
          </button>
        </div>
      </div>
    );

  return (
    <div className="pt-a">
      <Rows id={id} t={t} name={name} slotNames after={after} />
      <UndoBar id={id} t={t} />
      {draft ? (
        <div className="pa-panel pa-panel__preview">
          <div className="pa-panel--head">
            <b>{draft.name}</b>
            <button
              type="button"
              className="pa-icon"
              aria-label="Cancel"
              onClick={() => setDraft(null)}
            >
              <X size={16} />
            </button>
          </div>
          <UsageFields t={t} draft={draft} onChange={setDraft} />
          <NoteField value={draft.note} onChange={(note) => setDraft({ ...draft, note })} />
          <button
            type="button"
            className="pt-go"
            onClick={() => {
              actions.add(id, draft);
              setDraft(null);
            }}
          >
            <Plus size={14} /> Add
          </button>
          <Details entry={draft} note={false} />
        </div>
      ) : (
        <Search id={id} creatureName={creatureName} onPick={setDraft} />
      )}
      {!controller && (
        <>
          <button
            type="button"
            className="pt-quiet pa-open"
            aria-expanded={searching}
            onClick={() => setSearching(!searching)}
          >
            Legendary counters
          </button>
          {searching && <LegendaryCounters id={id} t={t} />}
        </>
      )}
    </div>
  );
}
