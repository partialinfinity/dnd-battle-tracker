import { Plus } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';

export default function Submit({ disabled }: { disabled: boolean }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="create-creature-form--submit"
      aria-label="Add creature"
    >
      <Plus {...iconProps} />
      Add
    </button>
  );
}
