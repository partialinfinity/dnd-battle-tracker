import { LoaderCircle, Pause, Radio, TriangleExclamationPoint } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import type { StatusTone } from '../../../display/statusTone';

export function StatusDot({ tone }: { tone: StatusTone }) {
  if (tone === 'problem') return <TriangleExclamationPoint {...iconProps} size={16} />;
  if (tone === 'waiting') return <Pause {...iconProps} size={16} />;
  if (tone === 'idle') return <Radio {...iconProps} />;
  return <span className={`share-dot share-dot__${tone}`} aria-hidden="true" />;
}

export function Spinner() {
  return <LoaderCircle {...iconProps} size={18} className="share-spinner" />;
}
