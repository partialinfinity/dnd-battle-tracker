import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';

/** How long "Link copied" shows before Copy link comes back. */
const COPIED_FOR = 2000;

/**
 * Copies a share link whole, Battle Key and all, without showing it: a
 * Dungeon Master's from the Share popover, or a Player's from their toolbar.
 */
export default function CopyLink({
  url,
  className = '',
  onCopied = () => {},
  focusTarget = false,
}: {
  url: string;
  className?: string;
  onCopied?: () => void;
  /** The button the Share popover focuses when it opens. */
  focusTarget?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), COPIED_FOR);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await window.navigator.clipboard.writeText(url);
      setCopied(true);
      onCopied();
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      className={`share-button share-button__outline share-copy ${className}`}
      onClick={copy}
      aria-label={copied ? 'Link copied' : 'Copy link'}
      title={copied ? 'Link copied' : 'Copy link'}
      data-autofocus={focusTarget || undefined}
    >
      <span className="share-copy--face" data-shown={!copied} aria-hidden="true">
        <Copy {...iconProps} size={18} />
        <span className="share-copy--label">Copy link</span>
      </span>
      <span className="share-copy--face" data-shown={copied} aria-hidden="true">
        <Check {...iconProps} size={18} />
        <span className="share-copy--label">Link copied</span>
      </span>
    </button>
  );
}
