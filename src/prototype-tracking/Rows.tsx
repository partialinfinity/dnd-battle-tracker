// PROTOTYPE (#158), throwaway. The labelled rows that won #159. Each variant says
// what a name looks like and what a row ends with.
import type { ReactNode } from 'react';
import { Crown, Hourglass, Shield } from 'lucide-react';
import { actions, useView, type Entry, type Kind, type Tracking } from './store';
import { limitLabel } from './shared';

/** Filled pips are available; tap a filled one to use, a ring to restore. */
export function Pips({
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

function Row({
  label,
  end,
  children,
  after,
}: {
  label: string;
  end?: ReactNode;
  children: ReactNode;
  after?: ReactNode;
}) {
  return (
    <>
      <div className="pt-row">
        <span className="pt-row--label">{label}</span>
        <div className="pt-row--body">
          {children}
          {end}
        </div>
      </div>
      {after}
    </>
  );
}

export type RowsProps = {
  id: number;
  t: Tracking;
  /** How an entry's name appears: what reading it starts from. */
  name: (entry: Entry, spell?: string) => ReactNode;
  /** Slot spells are named beside their level's dots. */
  slotNames?: boolean;
  end?: (kind: Kind | 'resistance') => ReactNode;
  after?: (kind: Kind | 'resistance') => ReactNode;
};

export default function Rows({ id, t, name, slotNames, end, after }: RowsProps) {
  const { controller } = useView();
  const of = (kind: Kind) => t.entries.filter((e) => e.kind === kind);
  const levels = Object.keys(t.slots).sort();
  const legendary = of('legendary');
  const remaining = t.pool ? t.pool.total - t.pool.used : 0;
  return (
    <>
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
          {t.pool && (
            <Row label="Legendary" end={end?.('legendary')} after={after?.('legendary')}>
              <Pips
                {...t.pool}
                shape="crown"
                label="Legendary Action use"
                onStep={(by) => actions.pool(id, by)}
              />
              {legendary.map((e) => (
                <span key={e.id} className="pa-legendary">
                  {name(e)}
                  <button
                    type="button"
                    className="pa-use"
                    disabled={e.cost! > remaining}
                    aria-label={`Use ${e.name}, costs ${e.cost}`}
                    onClick={() => actions.legendary(id, e.cost!)}
                  >
                    Use <span className="pt-cost">{e.cost}</span>
                  </button>
                </span>
              ))}
            </Row>
          )}
          {t.resistance && (
            <Row label="Resistance" end={end?.('resistance')} after={after?.('resistance')}>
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
      {levels.length > 0 && (
        <Row label="Slots" end={end?.('slot')} after={after?.('slot')}>
          {levels.map((level) => (
            <span key={level} className={slotNames ? 'pt-group pa-level' : 'pt-group'}>
              <small>{level}</small>
              <Pips
                {...t.slots[level]}
                shape="dot"
                label={`${level}-level slot`}
                onStep={(by) => actions.slot(id, level, by)}
              />
              {slotNames &&
                of('slot')
                  .filter((e) => e.level === level)
                  .map((e) => <span key={e.id}>{name(e)}</span>)}
            </span>
          ))}
        </Row>
      )}
      {of('limited').length > 0 && (
        <Row label="Limited" end={end?.('limited')} after={after?.('limited')}>
          {of('limited').map((e) => (
            <span key={e.id} className="pt-group">
              {name(e)}
              <Pips
                total={e.max!}
                used={e.used!}
                shape="diamond"
                label={e.name}
                onStep={(by) => actions.uses(id, e.id, by)}
              />
              <small>{limitLabel(e)}</small>
              {e.spells && (
                <small>
                  (
                  {e.spells.map((s, i) => (
                    <span key={s}>
                      {i > 0 && ', '}
                      {name(e, s)}
                    </span>
                  ))}
                  )
                </small>
              )}
            </span>
          ))}
        </Row>
      )}
      {of('atWill').length > 0 && (
        <Row label="At will" end={end?.('atWill')} after={after?.('atWill')}>
          {of('atWill').map((e) => (
            <span key={e.id}>{name(e)}</span>
          ))}
        </Row>
      )}
    </>
  );
}
