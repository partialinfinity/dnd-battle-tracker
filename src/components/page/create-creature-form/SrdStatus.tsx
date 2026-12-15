/** A picked monster's lookup, until its stats are in the form. */
export type Lookup = { monster: string; failed: boolean } | null;

type Props = {
  lookup: Lookup;
  /** The monster whose stats the form is using. */
  statsFrom: string | null;
  /** The monster list, while a name is being searched for. */
  search: 'loading' | 'failed' | null;
  onRemoveStats: () => void;
};

function message({ lookup, statsFrom, search }: Omit<Props, 'onRemoveStats'>) {
  if (lookup?.failed) return `SRD unavailable: enter ${lookup.monster}'s stats yourself.`;
  if (lookup) return `Loading ${lookup.monster}'s stats…`;
  if (statsFrom) return `Using ${statsFrom}'s SRD stats.`;
  if (search === 'failed') return 'SRD unavailable: enter the stats yourself.';
  if (search === 'loading') return 'Loading SRD monsters…';
  return '';
}

/** What the create-creature form is doing with the SRD. */
export default function SrdStatus({ onRemoveStats, ...state }: Props) {
  return (
    <div className="create-creature-form--srd">
      {/* Always rendered, so that a new message is announced. */}
      <p role="status">{message(state)}</p>
      {state.statsFrom && !state.lookup && (
        <button type="button" onClick={onRemoveStats}>
          Remove stats
        </button>
      )}
    </div>
  );
}
