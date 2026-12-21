import { X } from 'lucide-react';
import { iconProps } from '../glyphs/iconProps';
import { downloadSetAsideBattle } from '../../state/SaveManager';
import type { BattleError } from '../../domain/types';

function ErrorText({ error }: { error: BattleError }) {
  if (typeof error === 'string') return error;
  if (error.type !== 'SetAsideError') return error.message;
  // The autosave that couldn't be used, kept to download (ADR 0009).
  return (
    <>
      {error.message}{' '}
      <button type="button" className="error-bar--action" onClick={downloadSetAsideBattle}>
        Download the set-aside battle
      </button>
    </>
  );
}

export default function Errors({
  errors,
  dismissErrors,
}: {
  errors: BattleError[];
  dismissErrors: () => void;
}) {
  return (
    <div className="error-bar" role="alert">
      <div className="error-bar--errors">
        {errors.map((error, i) => {
          const isLast = i === errors.length - 1;
          const classes = isLast ? 'error-bar--error error-bar--error__last' : 'error-bar--error';
          return (
            <div className={classes} key={`error-${i}`}>
              <ErrorText error={error} />
            </div>
          );
        })}
      </div>
      <button
        className="error-bar--dismiss"
        title="Dismiss errors"
        aria-label="Dismiss errors"
        onClick={dismissErrors}
        type="button"
      >
        <X {...iconProps} />
      </button>
    </div>
  );
}
