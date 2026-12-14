import { X } from 'lucide-react';
import type { DisplayedCondition } from '../../../domain/types';

/** The Creature's conditions as chips under the HP bar, each with its own ×. */
export default function ConditionChips({
  name,
  conditions,
  onRemove,
  disabled = false,
}: {
  name: string;
  conditions: DisplayedCondition[];
  /** Absent in a Player Session: Players can't remove conditions. */
  onRemove?: (condition: DisplayedCondition) => void;
  /** Greyed out, with why: a Controller's card while the Dungeon Master is away. */
  disabled?: string | false;
}) {
  if (conditions.length === 0) return null;
  return (
    <ul className="condition-chips" aria-label={`${name} conditions`}>
      {conditions.map((condition) => (
        <li className="condition-chip" key={condition.text}>
          {condition.text}
          {onRemove && (
            <button
              type="button"
              className="condition-chip--remove"
              aria-label={`Remove ${condition.text} from ${name}`}
              title={disabled || `Remove ${condition.text}`}
              aria-disabled={disabled ? 'true' : undefined}
              onClick={() => {
                if (!disabled) onRemove(condition);
              }}
            >
              <X size={13} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
