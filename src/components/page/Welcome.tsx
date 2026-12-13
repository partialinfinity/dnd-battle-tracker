import { Swords } from 'lucide-react';
import { inlineIconProps } from '../glyphs/iconProps';

export default function Welcome() {
  return (
    <div className="welcome">
      <p>
        The initiative order will be displayed here. Add some creatures above and hit{' '}
        <strong className="welcome--start">
          <Swords {...inlineIconProps} /> Start battle
        </strong>{' '}
        to start combat!
      </p>
    </div>
  );
}
