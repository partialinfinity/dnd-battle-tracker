import { useRef, useState, type ReactNode } from 'react';

// The WAI-ARIA tabs pattern with automatic activation: the arrow keys move
// between tabs and select them, Home and End jump to the ends, and only the
// selected tab is in the tab order.
export default function TabList({
  id,
  labelledBy,
  tabs,
  panels,
  customClasses,
}: {
  id: string;
  labelledBy: string;
  tabs: { label: ReactNode; id: string }[];
  panels: ReactNode[];
  customClasses?: string;
}) {
  const [selected, setSelected] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const select = (tab: number) => {
    setSelected(tab);
    tabRefs.current[tab]?.focus();
  };

  const last = tabs.length - 1;
  const keyTargets: Record<string, () => number> = {
    ArrowRight: () => (selected === last ? 0 : selected + 1),
    ArrowLeft: () => (selected === 0 ? last : selected - 1),
    Home: () => 0,
    End: () => last,
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const target = keyTargets[e.key];
    if (!target) return;
    e.preventDefault();
    select(target());
  };

  return (
    <div className={`tablist-container ${customClasses}`}>
      <div role="tablist" className="tablist" aria-labelledby={labelledBy}>
        {tabs.map((tab, i) => {
          const { label, id: tabId } = tab;
          const isSelected = i === selected;
          const key = `${id}-${tabId}`;
          const panelId = `${id}-${tabId}-panel`;
          return (
            <button
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={panelId}
              tabIndex={isSelected ? 0 : -1}
              key={key}
              id={key}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              onClick={() => select(i)}
              onKeyDown={onKeyDown}
            >
              {label}
            </button>
          );
        })}
      </div>
      {panels.map((panel, i) => {
        const panelSelected = i === selected;
        const display = panelSelected ? 'block' : 'none';
        const { id: tab } = tabs[i];
        const tabId = `${id}-${tab}`;
        const key = `${id}-${tab}-panel`;
        return (
          <div role="tabpanel" key={key} id={key} aria-labelledby={tabId} style={{ display }}>
            {panelSelected && panel}
          </div>
        );
      })}
    </div>
  );
}
