import { useId } from 'react';

/** The Add and Change forms' Uses a Reaction tick box (#224). */
export default function ReactionField({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="spell-field spell-field__check">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <label htmlFor={id}>Uses a Reaction</label>
    </div>
  );
}
