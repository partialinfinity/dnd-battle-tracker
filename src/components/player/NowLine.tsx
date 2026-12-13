import { Play } from 'lucide-react';
import { nowAndNext } from '../../display/playerSession';

/**
 * A thin strip under the toolbar that stays in view: "▶ NOW Goblin #2 · UP
 * NEXT Mysterious glowing shape". Names are the ones Players see. Changes are
 * announced politely; the names tick up into place as the turn moves on.
 */
export default function NowLine({
  round,
  creatures,
  activeCreatureId,
}: {
  round: number;
  creatures: { id: number; name: string }[];
  activeCreatureId: number | null;
}) {
  const { now, next } = nowAndNext(creatures, activeCreatureId);
  return (
    <section className="now-line" aria-label="Now and up next">
      <p className="now-line--text" aria-live="polite">
        {round === 0 || !now ? (
          <>
            <span className="now-line--key">Getting ready</span>{' '}
            <span>· The battle hasn&apos;t started</span>
          </>
        ) : (
          <>
            <span className="now-line--now" key={`now:${activeCreatureId}`}>
              <span className="now-line--key">
                <Play size={12} strokeWidth={2} fill="currentColor" aria-hidden="true" /> Now
              </span>{' '}
              <b className="now-line--name">{now}</b>
            </span>
            {next && (
              <span className="now-line--next" key={`next:${activeCreatureId}`}>
                {' '}
                <span className="now-line--dot" aria-hidden="true">
                  ·
                </span>{' '}
                <span className="now-line--key">Up next</span>{' '}
                <span className="now-line--name">{next}</span>
              </span>
            )}
          </>
        )}
      </p>
    </section>
  );
}
