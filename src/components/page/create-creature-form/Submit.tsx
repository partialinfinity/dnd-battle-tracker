import { Plus } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';

export default function Submit() {
  return (
    <div className="create-creature-form--item__submit">
      <button type="submit" className="create-creature-form--submit">
        <Plus {...iconProps} />
        Add creature
      </button>
    </div>
  );
}
