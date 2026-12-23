import { useState, useRef, useEffect } from 'react';
import Input from '../form/Input';
import ExternalLink from './ExternalLink';
import { Search } from 'lucide-react';
import { iconProps } from '../glyphs/iconProps';

/** The rules search, there while it is open: it takes the focus, and starts empty. */
export default function RulesSearchBar({ onSearch }: { onSearch: () => void }) {
  const [value, setValue] = useState('');
  const anchorRef = useRef<HTMLAnchorElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => inputRef.current?.focus(), []);

  const RightControl = (
    <ExternalLink
      url={`https://www.dndbeyond.com/search?q=${encodeURIComponent(value)}`}
      ariaLabel={`Search ${value} on D&D Beyond`}
      title="D&D Beyond Rules Search"
      anchorRef={anchorRef}
      onClick={onSearch}
    >
      <Search {...iconProps} />
    </ExternalLink>
  );

  return (
    <aside className="rules-search-bar-wrapper" role="search">
      <div className="rules-search-bar rules-search-bar__entrance-animation">
        <Input
          ariaLabel="search rules using D&D Beyond"
          label="Search rules using D&D Beyond"
          rightControls={{ RightControl }}
          inputId="dnd-beyond-search"
          value={value}
          handleChange={(e) => setValue(e.target.value)}
          formHandler={(e) => {
            if (e.keyCode === 13) anchorRef.current?.click();
          }}
          inputRef={inputRef}
          customClasses="dnd-beyond-search"
        />
      </div>
    </aside>
  );
}
