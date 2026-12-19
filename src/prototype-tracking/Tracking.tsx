// PROTOTYPE (#159), throwaway. Three variants of tracking spells, Limited Uses
// and Legendary features on the Creature card, switched by ?variant=.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Crown, Hourglass, Infinity as AtWill, Shield, WandSparkles } from 'lucide-react';
import {
  actions,
  useAllTracking,
  useCanAct,
  useTracking,
  type Entry,
  type Tracking,
} from './store';
import './tracking.css';

const VARIANTS = { A: 'Labelled sections', B: 'Chips + turn tray', C: 'Counters, tabs + band' };
type Variant = keyof typeof VARIANTS;

const variantListeners = new Set<() => void>();
const readVariant = (): Variant => {
  const v = new URLSearchParams(window.location.search).get('variant') as Variant;
  return v in VARIANTS ? v : 'A';
};
const useVariant = () =>
  useSyncExternalStore(
    (l) => (variantListeners.add(l), () => variantListeners.delete(l)),
    readVariant,
  );

function cycle(by: number) {
  const keys = Object.keys(VARIANTS) as Variant[];
  const url = new URL(window.location.href);
  url.searchParams.set(
    'variant',
    keys[(keys.indexOf(readVariant()) + by + keys.length) % keys.length],
  );
  window.history.replaceState(null, '', url);
  variantListeners.forEach((l) => l());
}

type Props = { id: number; t: Tracking };

const left = (e: Entry) => e.max! - e.used!;
const limitLabel = (e: Entry) => (e.recharge ? `Recharge ${e.recharge}–6` : `${e.max}${e.per}`);
const slotLevels = (t: Tracking) => Object.keys(t.slots);
const ofKind = (t: Tracking, kind: Entry['kind']) => t.entries.filter((e) => e.kind === kind);

/** Filled pips are available; tap a filled one to use, a ring to restore. */
function Pips({
  total,
  used,
  shape,
  label,
  onStep,
}: {
  total: number;
  used: number;
  shape: 'dot' | 'diamond' | 'crown' | 'shield';
  label: string;
  onStep: (by: number) => void;
}) {
  return (
    <span className="pt-pips">
      {Array.from({ length: total }, (_, i) => {
        const available = i < total - used;
        return (
          <button
            key={i}
            type="button"
            className={`pt-pip pt-pip__${shape}${available ? ' pt-pip__on' : ''}`}
            aria-label={`${label}: ${available ? 'use' : 'restore'}`}
            title={available ? 'Use' : 'Restore'}
            onClick={() => onStep(available ? 1 : -1)}
          >
            {shape === 'shield' && <Shield size={16} aria-hidden="true" />}
            {shape === 'crown' && <Crown size={16} aria-hidden="true" />}
          </button>
        );
      })}
    </span>
  );
}

function LegendaryButtons({ id, t }: Props) {
  const remaining = t.pool!.total - t.pool!.used;
  return (
    <>
      {ofKind(t, 'legendary').map((e) => (
        <button
          key={e.id}
          type="button"
          className="pt-chip pt-chip__legendary"
          disabled={e.cost! > remaining}
          title={e.detail}
          onClick={() => actions.legendary(id, e.cost!)}
        >
          {e.name} <span className="pt-cost">{e.cost}</span>
        </button>
      ))}
    </>
  );
}

function Prompts({ id, t }: Props) {
  return (
    <>
      {t.prompts.map((entryId) => {
        const e = t.entries.find((x) => x.id === entryId)!;
        return (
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
        );
      })}
      {t.lastRoll && <p className="pt-roll">{t.lastRoll}</p>}
    </>
  );
}

/* ---------- A: everything visible, one labelled row per kind ---------- */

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="pt-row">
      <span className="pt-row--label">{label}</span>
      <div className="pt-row--body">{children}</div>
    </div>
  );
}

function VariantA({ id, t }: Props) {
  return (
    <div className="pt-a">
      <Prompts id={id} t={t} />
      {(t.pool || t.resistance) && (
        <div className={t.cue ? 'pt-legend pt-legend__cue' : 'pt-legend'}>
          {t.pool && (
            <Row label="Legendary">
              <Pips
                {...t.pool}
                shape="crown"
                label="Legendary Action use"
                onStep={(by) => actions.pool(id, by)}
              />
              <LegendaryButtons id={id} t={t} />
            </Row>
          )}
          {t.resistance && (
            <Row label="Resistance">
              <Pips
                {...t.resistance}
                shape="shield"
                label="Legendary Resistance"
                onStep={(by) => actions.resistance(id, by)}
              />
            </Row>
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
      {slotLevels(t).length > 0 && (
        <Row label="Slots">
          {slotLevels(t).map((level) => (
            <span key={level} className="pt-group">
              <small>{level}</small>
              <Pips
                {...t.slots[level]}
                shape="dot"
                label={`${level}-level slot`}
                onStep={(by) => actions.slot(id, level, by)}
              />
            </span>
          ))}
        </Row>
      )}
      {ofKind(t, 'limited').length > 0 && (
        <Row label="Limited">
          {ofKind(t, 'limited').map((e) => (
            <span key={e.id} className="pt-group">
              <span>{e.name}</span>
              <Pips
                total={e.max!}
                used={e.used!}
                shape="diamond"
                label={e.name}
                onStep={(by) => actions.uses(id, e.id, by)}
              />
              <small>{limitLabel(e)}</small>
            </span>
          ))}
        </Row>
      )}
      {ofKind(t, 'atWill').length > 0 && (
        <Row label="At will">
          <span className="pt-muted">
            {ofKind(t, 'atWill')
              .map((e) => e.name)
              .join(', ')}
          </span>
        </Row>
      )}
    </div>
  );
}

/* ---------- B: every item a chip; turn events in a floating tray ---------- */

function VariantB({ id, t }: Props) {
  return (
    <div className="pt-b">
      {t.pool && (
        <button
          type="button"
          className="pt-chip pt-chip__counter"
          title="Tap to use one; refills on its turn"
          onClick={() => actions.pool(id, t.pool!.used === t.pool!.total ? -t.pool!.total : 1)}
        >
          <Crown size={14} aria-hidden="true" /> Legendary {t.pool.total - t.pool.used}/
          {t.pool.total}
        </button>
      )}
      {t.resistance && (
        <button
          type="button"
          className="pt-chip pt-chip__counter"
          onClick={() =>
            actions.resistance(
              id,
              t.resistance!.used === t.resistance!.total ? -t.resistance!.total : 1,
            )
          }
        >
          <Shield size={14} aria-hidden="true" /> Resistance{' '}
          {t.resistance.total - t.resistance.used}/{t.resistance.total}
        </button>
      )}
      {slotLevels(t).map((level) => {
        const s = t.slots[level];
        const n = s.total - s.used;
        const names = t.entries.filter((e) => e.level === level).map((e) => e.name);
        return (
          <button
            key={level}
            type="button"
            className={n ? 'pt-chip' : 'pt-chip pt-chip__spent'}
            title={names.join(', ')}
            onClick={() => actions.slot(id, level, n ? 1 : -s.total)}
          >
            <WandSparkles size={14} aria-hidden="true" /> {level} · {n}/{s.total}
          </button>
        );
      })}
      {ofKind(t, 'limited').map((e) => (
        <button
          key={e.id}
          type="button"
          className={left(e) ? 'pt-chip' : 'pt-chip pt-chip__spent'}
          title={limitLabel(e)}
          onClick={() => actions.uses(id, e.id, left(e) ? 1 : -e.max!)}
        >
          <Hourglass size={14} aria-hidden="true" /> {e.name}
          {e.max! > 1 && ` ${left(e)}/${e.max}`}
        </button>
      ))}
      {ofKind(t, 'atWill').map((e) => (
        <span key={e.id} className="pt-chip pt-chip__atwill">
          <AtWill size={14} aria-hidden="true" /> {e.name}
        </span>
      ))}
      {t.pool && <LegendaryButtons id={id} t={t} />}
    </div>
  );
}

/** B's tray: cues and recharge prompts, wherever the Dungeon Master has scrolled. */
function Tray({ names }: { names: Record<number, string> }) {
  const all = useAllTracking();
  const due = Object.entries(all).filter(([, t]) => t.cue || t.prompts.length || t.lastRoll);
  if (!due.length) return null;
  return (
    <div className="pt-tray">
      {due.map(([key, t]) => {
        const id = Number(key);
        return (
          <section key={id}>
            <b>{names[id]}</b>
            {t.cue && (
              <div className="pt-tray--actions">
                <span>Legendary Action? {t.pool!.total - t.pool!.used} left</span>
                <LegendaryButtons id={id} t={t} />
                <button type="button" className="pt-quiet" onClick={() => actions.dismissCue(id)}>
                  Skip
                </button>
              </div>
            )}
            <Prompts id={id} t={t} />
          </section>
        );
      })}
    </div>
  );
}

/* ---------- C: boss counters always on top, the rest behind tabs, a band for turn events ---------- */

function VariantC({ id, t }: Props) {
  const [tab, setTab] = useState<'spells' | 'abilities' | null>(null);
  const spells = t.entries.filter(
    (e) => e.kind === 'slot' || e.kind === 'atWill' || (e.kind === 'limited' && !e.recharge),
  );
  const abilities = t.entries.filter((e) => e.kind === 'legendary' || e.recharge);
  const slotsLeft = slotLevels(t).reduce((n, l) => n + t.slots[l].total - t.slots[l].used, 0);

  const line = (e: Entry) => (
    <li key={e.id}>
      <span>
        {e.name}{' '}
        <small>
          {e.kind === 'slot'
            ? `${e.level} slot`
            : e.kind === 'atWill'
              ? 'at will'
              : e.kind === 'legendary'
                ? `costs ${e.cost}`
                : limitLabel(e)}
        </small>
      </span>
      {e.kind === 'slot' && (
        <button
          type="button"
          className="pt-go"
          disabled={t.slots[e.level!].used >= t.slots[e.level!].total}
          onClick={() => actions.slot(id, e.level!, 1)}
        >
          Cast
        </button>
      )}
      {e.kind === 'limited' && (
        <Pips
          total={e.max!}
          used={e.used!}
          shape="diamond"
          label={e.name}
          onStep={(by) => actions.uses(id, e.id, by)}
        />
      )}
      {e.kind === 'legendary' && (
        <button
          type="button"
          className="pt-go"
          disabled={e.cost! > t.pool!.total - t.pool!.used}
          onClick={() => actions.legendary(id, e.cost!)}
        >
          Use
        </button>
      )}
    </li>
  );

  return (
    <div className="pt-c">
      {t.cue && (
        <div className="pt-band" role="status">
          <Crown size={16} aria-hidden="true" />
          <b>Legendary Action?</b>
          <LegendaryButtons id={id} t={t} />
          <button type="button" className="pt-quiet" onClick={() => actions.dismissCue(id)}>
            Skip
          </button>
        </div>
      )}
      <Prompts id={id} t={t} />
      {(t.pool || t.resistance) && (
        <div className="pt-meters">
          {t.pool && (
            <span>
              Actions{' '}
              <Pips
                {...t.pool}
                shape="crown"
                label="Legendary Action use"
                onStep={(by) => actions.pool(id, by)}
              />
            </span>
          )}
          {t.resistance && (
            <span>
              Resistance{' '}
              <Pips
                {...t.resistance}
                shape="shield"
                label="Legendary Resistance"
                onStep={(by) => actions.resistance(id, by)}
              />
            </span>
          )}
        </div>
      )}
      {slotLevels(t).length > 0 && (
        <div className="pt-meters">
          {slotLevels(t).map((level) => (
            <span key={level} className="pt-group">
              <small>{level}</small>
              <Pips
                {...t.slots[level]}
                shape="dot"
                label={`${level}-level slot`}
                onStep={(by) => actions.slot(id, level, by)}
              />
            </span>
          ))}
        </div>
      )}
      <div className="pt-tabs">
        {(['spells', 'abilities'] as const).map((name) => {
          const list = name === 'spells' ? spells : abilities;
          if (!list.length) return null;
          return (
            <button
              key={name}
              type="button"
              className="pt-tab"
              aria-expanded={tab === name}
              onClick={() => setTab(tab === name ? null : name)}
            >
              {name === 'spells'
                ? `Spells (${spells.length}${slotsLeft ? `, ${slotsLeft} slots` : ''})`
                : `Abilities (${abilities.length})`}
            </button>
          );
        })}
      </div>
      {tab && <ul className="pt-list">{(tab === 'spells' ? spells : abilities).map(line)}</ul>}
    </div>
  );
}

export default function PrototypeTracking({ id }: { id: number }) {
  const t = useTracking(id);
  const variant = useVariant();
  if (!t) return null;
  const Variant = { A: VariantA, B: VariantB, C: VariantC }[variant];
  return <Variant key={variant} id={id} t={t} />;
}

/** Beside Next turn, so a boss scrolled off screen isn't missed. */
export function CanActNote() {
  const names = useCanAct();
  if (names.length === 0) return null;
  return (
    <p className="pt-can-act" role="status">
      <Crown size={14} aria-hidden="true" /> Can act: <b>{names.join(', ')}</b>
    </p>
  );
}

export function PrototypeBar({ names }: { names: Record<number, string> }) {
  const variant = useVariant();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, [contenteditable]')) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key === 'ArrowLeft') cycle(-1);
      if (e.key === 'ArrowRight') cycle(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="pt-floating">
      {variant === 'B' && <Tray names={names} />}
      <div className="pt-switcher">
        <button type="button" aria-label="Previous variant" onClick={() => cycle(-1)}>
          ←
        </button>
        <span>
          {variant} ({VARIANTS[variant]})
        </span>
        <button type="button" aria-label="Next variant" onClick={() => cycle(1)}>
          →
        </button>
      </div>
    </div>
  );
}
