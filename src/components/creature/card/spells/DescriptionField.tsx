import { useId } from 'react';
import { MAX_DESCRIPTION_LENGTH } from '../../../../domain/spellcasting';

/** What someone types about a spell: shown first in its details, alongside any SRD text. */
export default function DescriptionField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="spell-field spell-field__description">
      <label htmlFor={id}>Custom Description (Optional)</label>
      <textarea
        id={id}
        rows={3}
        maxLength={MAX_DESCRIPTION_LENGTH}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
