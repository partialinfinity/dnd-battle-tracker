import { Plus } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';

export default function Submit() {
  return (
    <button type="submit" className="create-creature-form--submit" aria-label="Add creature">
      <Plus {...iconProps} />
      Add
    </button>
  );
}
