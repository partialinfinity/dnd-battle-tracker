import { Swords } from 'lucide-react';
import { inlineIconProps } from './iconProps';

/** Marks the creature whose turn it is, on its card header. */
export default function ActiveCreatureIcon({ className }: { className?: string }) {
  return (
    <Swords
      {...inlineIconProps}
      className={className}
      aria-hidden={false}
      role="img"
      aria-label="Active creature"
    >
      <title>Active creature</title>
    </Swords>
  );
}
