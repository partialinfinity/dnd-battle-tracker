import roll from '../../../domain/dice';
import { rechargeFrom } from '../../../state/RechargeManager';
import type { LimitedUse } from '../../../domain/types';

/** The roll a Recharge needs: "5–6", or "6". */
export function rechargeRange({ limit }: LimitedUse) {
  const from = rechargeFrom(limit);
  return from === 6 ? '6' : `${from}–6`;
}

/** A d6 rolled on this device, for a Recharge: a Controller's is sent, and checked. */
export function rollD6(): number {
  const { result } = roll('1d6');
  return typeof result === 'number' ? result : 1;
}

/**
 * The dashed prompts at the top of the card when its turn starts: one per spent
 * Recharge, with Roll d6 and Not now. Neither rolls until pressed.
 */
export default function RechargePrompts({
  recharges,
  disabled,
  onAnswer,
}: {
  recharges: LimitedUse[];
  /** Why the buttons do nothing: a Controller's Dungeon Master is away. */
  disabled?: string | false;
  /** A roll of 1 to 6, or null for Not now. */
  onAnswer?: (recharge: LimitedUse, roll: number | null) => void;
}) {
  if (recharges.length === 0 || !onAnswer) return null;
  const answer = (recharge: LimitedUse, rolled: () => number | null) => () => {
    if (!disabled) onAnswer(recharge, rolled());
  };
  const buttonProps = {
    type: 'button' as const,
    'aria-disabled': disabled ? ('true' as const) : undefined,
    title: disabled || undefined,
  };
  return (
    <div className="recharge-prompts">
      {recharges.map((recharge) => (
        <div
          key={recharge.id}
          role="group"
          aria-label={`Recharge ${recharge.name}`}
          className="recharge-prompt"
        >
          <p className="recharge-prompt--text">
            <strong>{recharge.name}</strong> is spent: it recharges on a {rechargeRange(recharge)}.
          </p>
          <div className="recharge-prompt--actions">
            <button
              {...buttonProps}
              className="recharge-prompt--roll"
              onClick={answer(recharge, rollD6)}
            >
              Roll d6
            </button>
            <button
              {...buttonProps}
              className="recharge-prompt--dismiss"
              onClick={answer(recharge, () => null)}
            >
              Not now
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
