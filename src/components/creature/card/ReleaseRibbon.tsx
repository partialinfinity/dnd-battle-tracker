import { useContext } from 'react';
import { Hand, X } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import ControlContext from '../../app/ControlContext';
import { displayNameLabel } from '../../../sharing/roster';

/**
 * Beside the Controller pill, when the Controller released Control this turn:
 * "✋ Alice released Control · Give back · ×". It goes at the next turn, when
 * dismissed, or once Control is given back.
 */
export default function ReleaseRibbon({ creatureId, name }: { creatureId: number; name: string }) {
  const control = useContext(ControlContext);
  const release = control?.releases[creatureId];
  if (!control || !release) return null;
  const player = displayNameLabel(release.displayName);
  return (
    <span className="release-ribbon" role="status">
      <Hand {...iconProps} size={14} />
      <span>{player} released Control</span>
      <button
        type="button"
        className="release-ribbon--give-back"
        aria-label={`Give back Control of ${name} to ${player}`}
        onClick={() => control.giveBack(creatureId)}
      >
        Give back
      </button>
      <button
        type="button"
        className="release-ribbon--dismiss"
        aria-label={`Dismiss: ${player} released Control of ${name}`}
        title="Dismiss"
        onClick={() => control.dismissRelease(creatureId)}
      >
        <X {...iconProps} size={14} />
      </button>
    </span>
  );
}
