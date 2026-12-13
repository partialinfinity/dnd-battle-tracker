import ExternalLink from '../../../page/ExternalLink';
import { ScrollText } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';

function StatBlockLink({ url }: { url: string }) {
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;

  return (
    <ExternalLink url={url} className={`button ${textButtonClass}`} ariaLabel="Stat Block">
      <ScrollText {...iconProps} />
      Stat Block
    </ExternalLink>
  );
}

export default StatBlockLink;
