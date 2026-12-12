import type { MouseEventHandler, ReactNode, Ref } from 'react';

type ExternalLinkProps = {
  /** A Player's Conditions have no link. */
  url?: string;
  children?: ReactNode;
  className?: string;
  title?: string;
  ariaLabel?: string;
  anchorRef?: Ref<HTMLAnchorElement>;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

function ExternalLink({
  url,
  children,
  className,
  title,
  ariaLabel,
  anchorRef,
  onClick,
}: ExternalLinkProps) {
  return (
    <a
      title={title}
      aria-label={ariaLabel}
      className={className}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      ref={anchorRef}
      onClick={onClick}
    >
      {children}
    </a>
  );
}

export default ExternalLink;
