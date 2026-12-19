// PROTOTYPE (#158), throwaway. The pieces all three variants lay out their own way:
// searching, saying how an entry is used, and its details.
import { useEffect, useId, useState, type ReactNode } from 'react';
import { maxSpellSlots } from '../domain/spellcasting';
import type { SpellLevel } from '../domain/types';
import { listSpells, type SpellSummary } from '../srd';
import {
  abilitiesOf,
  actions,
  LEVELS,
  useView,
  type Draft,
  type Entry,
  type Kind,
  type Tracking,
} from './store';

export const KIND_LABEL: Record<Kind, string> = {
  atWill: 'At will',
  slot: 'Spell slots',
  limited: 'Limited Use',
  legendary: 'Legendary Action',
};

export const limitLabel = (e: { recharge?: number; max?: number; per?: string }) =>
  e.recharge ? `Recharge ${e.recharge}–6` : `${e.max}${e.per}`;

export const usageLabel = (e: Entry) => {
  if (e.kind === 'slot') return `${e.level} level slot`;
  if (e.kind === 'limited') return limitLabel(e);
  if (e.kind === 'legendary') return `Legendary Action, costs ${e.cost}`;
  return 'At will';
};

/* ---------- SRD text ---------- */

type SpellText = {
  level: number;
  casting_time: string;
  range: string;
  duration: string;
  concentration: boolean;
  components: string[];
  material?: string;
  school: { name: string };
  description: string;
  higher_level?: string;
};

const texts = new Map<string, Promise<SpellText>>();
function fetchText(slug: string) {
  let text = texts.get(slug);
  if (!text) {
    text = fetch(`https://www.dnd5eapi.co/api/2024/spells/${slug}`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<SpellText>;
    });
    text.catch(() => texts.delete(slug));
    texts.set(slug, text);
  }
  return text;
}

const findSpell = (spells: SpellSummary[], name: string) =>
  spells.find((s) => s.name.toLowerCase() === name.toLowerCase());

/** undefined while loading, null when there is nothing to show. */
function useSpellText(name: string | null) {
  const { offline } = useView();
  const [found, setFound] = useState<{ name: string; text: SpellText | null }>();
  useEffect(() => {
    if (!name || offline) return undefined;
    let stale = false;
    listSpells()
      .then((spells) => {
        const spell = findSpell(spells, name);
        return spell ? fetchText(spell.id) : null;
      })
      .then(
        (text) => !stale && setFound({ name, text }),
        () => !stale && setFound({ name, text: null }),
      );
    return () => {
      stale = true;
    };
  }, [name, offline]);
  if (!name) return { text: null, offline: false };
  if (offline) return { text: null, offline: true };
  return { text: found?.name === name ? found.text : undefined, offline: false };
}

function SpellBody({ name }: { name: string }) {
  const { text, offline } = useSpellText(name);
  if (offline)
    return (
      <p className="pa-muted">
        SRD text is unavailable. It is tried again when you next open this.
      </p>
    );
  if (text === undefined) return <p className="pa-muted">Loading SRD text…</p>;
  if (text === null) return <p className="pa-muted">Not in the SRD.</p>;
  return (
    <>
      <p className="pa-muted">
        {text.level ? `Level ${text.level} ` : 'Cantrip, '}
        {text.school.name}
      </p>
      <dl className="pa-facts">
        <dt>Casting</dt>
        <dd>{text.casting_time}</dd>
        <dt>Range</dt>
        <dd>{text.range}</dd>
        <dt>Components</dt>
        <dd>
          {text.components.join(', ')}
          {text.material && ` (${text.material})`}
        </dd>
        <dt>Duration</dt>
        <dd>
          {text.concentration && 'Concentration, '}
          {text.duration}
        </dd>
      </dl>
      {text.description.split('\n').map((line) => (
        <p key={line}>{line}</p>
      ))}
      {text.higher_level && (
        <p>
          <b>Higher levels.</b> {text.higher_level}
        </p>
      )}
    </>
  );
}

/** The typed note first, then the monster's text, then each spell's SRD text. */
export function Details({ entry, note = true }: { entry: Draft; note?: boolean }) {
  const spells = entry.spells ?? (entry.ability ? [] : [entry.name]);
  return (
    <div className="pa-details">
      {note && entry.note && <p className="pa-note">{entry.note}</p>}
      {entry.detail && <p>{entry.detail}</p>}
      {entry.ability && !entry.detail && !entry.note && <p className="pa-muted">No description.</p>}
      {spells.map((name) => (
        <div key={name}>
          {entry.spells && <h4>{name}</h4>}
          <SpellBody name={name} />
        </div>
      ))}
    </div>
  );
}

export function NoteField({ value, onChange }: { value?: string; onChange: (v: string) => void }) {
  return (
    <label className="pa-field pa-field__wide">
      Your note (saved with the Creature)
      <textarea
        rows={2}
        maxLength={1000}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

/* ---------- Search ---------- */

type Result = { key: string; label: string; tag: string; draft: () => Promise<Draft> };

const base = { kind: 'atWill' as Kind, max: 1, per: '/day', cost: 1, level: '1st' };

/** An SRD spell arrives at its own level: a cantrip at will, the rest from slots. */
async function spellDraft(name: string, slug: string): Promise<Draft> {
  try {
    const { level } = await fetchText(slug);
    return level ? { ...base, name, kind: 'slot', level: LEVELS[level - 1] } : { ...base, name };
  } catch {
    return { ...base, name };
  }
}

/**
 * SRD spells, this monster's SRD abilities, and whatever was typed as homebrew.
 * `kind` narrows it to what that way of being used can hold.
 */
export function Search({
  id,
  creatureName,
  kind,
  onPick,
  autoFocus,
  placeholder = 'Add a spell or ability…',
}: {
  id: number;
  creatureName: string;
  kind?: Kind;
  onPick: (draft: Draft) => void;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const listId = useId();
  const { offline, controller } = useView();
  const [query, setQuery] = useState('');
  const [focus, setFocus] = useState(0);
  const [spells, setSpells] = useState<SpellSummary[]>([]);
  useEffect(() => {
    listSpells().then(setSpells, () => {});
  }, []);

  const q = query.trim().toLowerCase();
  const allowsAbility = !kind || kind === 'limited' || kind === 'legendary';
  const withKind = (d: Draft): Draft => (kind ? { ...d, kind } : d);
  const results: Result[] = [];
  if (allowsAbility) {
    abilitiesOf(id)
      .filter((a) => a.name.toLowerCase().includes(q))
      .filter((a) => (!kind || a.kind === kind) && !(controller && a.kind === 'legendary'))
      .forEach((a) =>
        results.push({
          key: `m:${a.name}`,
          label: a.name,
          tag: `${creatureName} ability`,
          draft: async () => ({ ...base, ...a, ability: true }),
        }),
      );
  }
  if (q.length >= 2) {
    if (!offline) {
      spells
        .filter((s) => s.name.toLowerCase().includes(q))
        .sort(
          (a, b) =>
            Number(!a.name.toLowerCase().startsWith(q)) -
            Number(!b.name.toLowerCase().startsWith(q)),
        )
        .slice(0, 6)
        .forEach((s) =>
          results.push({
            key: s.id,
            label: s.name,
            tag: 'SRD spell',
            draft: async () => withKind(await spellDraft(s.name, s.id)),
          }),
        );
    }
    const typed = query.trim();
    results.push({
      key: 'hs',
      label: typed,
      tag: 'New homebrew spell',
      draft: async () => withKind({ ...base, name: typed }),
    });
    if (allowsAbility) {
      results.push({
        key: 'ha',
        label: typed,
        tag: 'New homebrew ability',
        draft: async () => ({ ...base, name: typed, kind: kind ?? 'limited', ability: true }),
      });
    }
  }

  const pick = async (result: Result) => {
    setQuery('');
    setFocus(0);
    onPick(await result.draft());
  };

  return (
    <div className="pa-search">
      <input
        type="text"
        role="combobox"
        aria-label={`${placeholder} (${creatureName})`}
        aria-expanded={results.length > 0 && q.length > 0}
        aria-controls={listId}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus={autoFocus}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setFocus(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setFocus(Math.min(results.length - 1, focus + 1));
          else if (e.key === 'ArrowUp') setFocus(Math.max(0, focus - 1));
          else if (e.key === 'Enter' && results[focus]) pick(results[focus]);
          else if (e.key === 'Escape' && query) setQuery('');
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      />
      {results.length > 0 && (q.length > 0 || autoFocus) && (
        <ul id={listId} role="listbox">
          {results.map((r, i) => (
            <li key={r.key} role="option" aria-selected={i === focus}>
              <button type="button" tabIndex={-1} onClick={() => pick(r)}>
                <span>{r.label}</span>
                <small>{r.tag}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {offline && q.length >= 2 && (
        <p className="pa-muted">SRD unavailable: type the name to add it.</p>
      )}
    </div>
  );
}

/* ---------- How it is used ---------- */

function Num({
  label,
  value,
  min = 1,
  max = 9,
  onChange,
}: {
  label: ReactNode;
  value: number;
  min?: number;
  max?: number;
  onChange: (n: number) => void;
}) {
  return (
    <span className="pa-field">
      {label}
      <span className="pa-num">
        <button
          type="button"
          aria-label="Fewer"
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          −
        </button>
        <b>{value}</b>
        <button
          type="button"
          aria-label="More"
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          +
        </button>
      </span>
    </span>
  );
}

export { Num };

/** `fixedKind` hides the choice of how it is used, where the place it was added says so. */
export function UsageFields({
  t,
  draft,
  onChange,
  fixedKind,
}: {
  t: Tracking;
  draft: Draft;
  onChange: (d: Draft) => void;
  fixedKind?: boolean;
}) {
  const { controller } = useView();
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const kinds = (Object.keys(KIND_LABEL) as Kind[]).filter(
    (k) =>
      !(controller && k === 'legendary') && !(draft.ability && (k === 'atWill' || k === 'slot')),
  );
  const shared = t.entries.filter((e) => e.kind === 'limited' && !e.ability && !e.recharge);
  const joining = shared.find((e) => e.id === draft.joinId);
  return (
    <div className="pa-usage">
      {!fixedKind && (
        <span className="pa-segments" role="radiogroup" aria-label="How it is used">
          {kinds.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={draft.kind === k}
              onClick={() => set({ kind: k })}
            >
              {KIND_LABEL[k]}
            </button>
          ))}
        </span>
      )}
      {draft.kind === 'slot' && (
        <>
          <label className="pa-field">
            Level
            <select value={draft.level} onChange={(e) => set({ level: e.target.value })}>
              {LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <Num
            label={`${draft.level}-level slots`}
            value={t.slots[draft.level!]?.total ?? draft.slotTotal ?? 2}
            max={maxSpellSlots[draft.level as SpellLevel]}
            onChange={(slotTotal) => set({ slotTotal })}
          />
        </>
      )}
      {draft.kind === 'limited' && (
        <>
          {!draft.ability && shared.length > 0 && !draft.id && (
            <label className="pa-field">
              Shares uses with
              <select
                value={draft.joinId ?? ''}
                onChange={(e) => set({ joinId: e.target.value || undefined })}
              >
                <option value="">Nothing (its own count)</option>
                {shared.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {joining && (
            <label className="pa-field">
              Name of the shared Limited Use
              <input
                type="text"
                value={draft.groupName ?? joining.name}
                onChange={(e) => set({ groupName: e.target.value })}
              />
            </label>
          )}
          {!joining && (
            <>
              <label className="pa-field">
                Comes back
                <select
                  value={draft.recharge ? 'recharge' : draft.per}
                  onChange={(e) =>
                    e.target.value === 'recharge'
                      ? set({ recharge: 5, max: 1 })
                      : set({ recharge: undefined, per: e.target.value })
                  }
                >
                  <option value="/day">per day</option>
                  <option value="/rest">per Short or Long Rest</option>
                  <option value="recharge">on a Recharge roll</option>
                </select>
              </label>
              {draft.recharge ? (
                <Num
                  label="Recharges on (to 6)"
                  value={draft.recharge}
                  min={2}
                  max={6}
                  onChange={(recharge) => set({ recharge })}
                />
              ) : (
                <Num label="Uses" value={draft.max!} onChange={(max) => set({ max })} />
              )}
            </>
          )}
        </>
      )}
      {draft.kind === 'legendary' && (
        <Num label="Cost" value={draft.cost!} max={3} onChange={(cost) => set({ cost })} />
      )}
    </div>
  );
}

/** Legendary Resistance and the pool's size: counters, not entries in the list. */
export function LegendaryCounters({ id, t }: { id: number; t: Tracking }) {
  return (
    <div className="pa-usage">
      {t.pool && (
        <Num
          label="Legendary Action pool"
          value={t.pool.total}
          onChange={(n) => actions.setPool(id, n)}
        />
      )}
      <Num
        label="Legendary Resistance"
        value={t.resistance?.total ?? 0}
        min={0}
        onChange={(n) => actions.setResistance(id, n)}
      />
    </div>
  );
}

export function UndoBar({ id, t }: { id: number; t: Tracking }) {
  if (!t.undo) return null;
  return (
    <p className="pa-undo" role="status">
      {t.undo.message}.
      <button type="button" className="pt-quiet" onClick={() => actions.undo(id)}>
        Undo
      </button>
    </p>
  );
}
