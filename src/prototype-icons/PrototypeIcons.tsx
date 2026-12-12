// PROTOTYPE (throwaway, branch prototype/icon-mapping). Never merged.
//
// Question (wayfinder ticket #69): which Lucide icon, or local game-icons glyph,
// replaces each current icon; which icons gain visible labels; what stroke width
// and sizes fit Tome?
//
// One page at /?icons (dev only), in the Tome theme. Three labelling rules,
// switchable with ?variant=a|b|c (or the floating bar, or ← →):
//   A  Quiet: only the primary action is labelled; the rest icon-only + tooltip
//   B  Spelled out: every control labelled; on a phone the toolbar scrolls
//   C  Where it's a guess: primary + metaphor icons labelled, universal glyphs
//      (× + − ⋯ ☰ chevrons) icon-only; on a phone labels go under the icon
// The bar also sets stroke width, icon size and the scheme. Click a candidate
// in the sheet to try it everywhere; "Copy choices" puts the verdict on the
// clipboard.
import { useEffect, useState, useSyncExternalStore } from 'react';
import * as Lucide from 'lucide-react';
import { GI } from './gameIcons';
import { ALL, CURRENT, NEW, type Concept, type Kind } from './mapping';
import tokensRaw from '../prototype-theme/tokens.css?raw';
import './icons.css';

const currentIcons = import.meta.glob('../components/icons/*.tsx', { eager: true }) as Record<
  string,
  { default: () => React.ReactNode }
>;
const CurrentIcon = ({ name }: { name: string }) => {
  const C = currentIcons[`../components/icons/${name}.tsx`]?.default;
  return C ? <span className="pi-current"><C /></span> : null;
};

/* ---------- store ---------- */

const VARIANTS = ['a', 'b', 'c'] as const;
type Variant = (typeof VARIANTS)[number];
const VNAME: Record<Variant, string> = { a: 'Quiet', b: 'Spelled out', c: "Labelled where it's a guess" };
const STROKES = [1.5, 1.75, 2] as const;
const SIZES = [16, 18, 20, 24] as const;
const SCHEMES = ['system', 'light', 'dark'] as const;

type Store = {
  variant: Variant;
  stroke: number;
  size: number;
  scheme: (typeof SCHEMES)[number];
  choice: Record<string, number>;
};
const q = new URLSearchParams(window.location.search);
let store: Store = {
  variant: (VARIANTS as readonly string[]).includes(q.get('variant') ?? '') ? (q.get('variant') as Variant) : 'c',
  stroke: 1.75,
  size: 20,
  scheme: 'system',
  choice: {},
};
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const useStore = () => useSyncExternalStore(subscribe, () => store);
function set(patch: Partial<Store>) {
  store = { ...store, ...patch };
  const url = new URL(window.location.href);
  url.searchParams.set('variant', store.variant);
  window.history.replaceState(null, '', url);
  document.documentElement.style.colorScheme = store.scheme === 'system' ? 'light dark' : store.scheme;
  listeners.forEach((l) => l());
}

export const isPrototypeIcons = () => import.meta.env.DEV && q.has('icons');

/* ---------- icons ---------- */

const byId = Object.fromEntries(ALL.map((c) => [c.id, c])) as Record<string, Concept>;

function Glyph({ set: s, name, size, stroke }: { set: string; name: string; size: number; stroke: number }) {
  if (s === 'lucide') {
    const C = (Lucide as unknown as Record<string, React.ComponentType<Lucide.LucideProps>>)[name];
    return C ? <C size={size} strokeWidth={stroke} aria-hidden="true" /> : <span>?{name}</span>;
  }
  if (s === 'gi') {
    // game-icons are filled silhouettes; drawn ~2px larger so they sit level with the strokes
    const g = GI[name];
    return (
      <svg width={size + 2} height={size + 2} viewBox="0 0 512 512" fill="currentColor" aria-hidden="true">
        {g?.d.map((d) => <path key={d.slice(0, 24)} d={d} />)}
      </svg>
    );
  }
  return null;
}

function Ic({ id, size }: { id: string; size?: number }) {
  const st = useStore();
  const c = byId[id];
  const cand = c.candidates[st.choice[id] ?? 0];
  return <Glyph set={cand.set} name={cand.name} size={size ?? st.size} stroke={st.stroke} />;
}

function showLabel(kind: Kind, v: Variant) {
  if (kind === 'primary') return true;
  if (v === 'a') return false;
  if (v === 'b') return true;
  return kind === 'metaphor';
}

/** A control: icon + label per the variant's rule; icon-only ones get a tooltip and an accessible name. */
function Ctl({
  id,
  text,
  filled,
  phone,
  pressed,
  className = '',
}: {
  id: string;
  text?: string;
  filled?: boolean;
  phone?: boolean;
  pressed?: boolean;
  className?: string;
}) {
  const st = useStore();
  const c = byId[id];
  const label = text ?? c.label;
  const visible = showLabel(c.kind, st.variant);
  const stacked = phone && st.variant === 'c' && c.kind === 'metaphor';
  const cand = c.candidates[st.choice[id] ?? 0];
  return (
    <button
      type="button"
      className={`pi-btn ${filled ? 'pi-btn--filled' : ''} ${stacked ? 'pi-btn--stacked' : ''} ${visible ? '' : 'pi-btn--icon'} ${className}`}
      aria-label={visible ? undefined : label}
      aria-pressed={pressed}
      title={visible ? undefined : label}
    >
      {cand.set !== 'none' && <Ic id={id} />}
      {(visible || cand.set === 'none') && <span className="pi-btn__text">{label}</span>}
    </button>
  );
}

/* ---------- context mock-ups ---------- */

function BattleToolbar({ phone, round0 }: { phone?: boolean; round0?: boolean }) {
  return (
    <div className="pi-toolbar">
      <Ctl id="battlemenu" phone={phone} />
      <div className="pi-stat"><span className="pi-stat__k">Round</span><span className="pi-stat__v">{round0 ? 0 : 3}</span></div>
      {!phone && <div className="pi-stat"><span className="pi-stat__k">Time</span><span className="pi-stat__v">0:12</span></div>}
      <Ctl id="live" text="Live" phone={phone} className="pi-btn--live" />
      <span className="pi-spacer" />
      {round0 ? <Ctl id="start" text="Start (2 missing)" filled phone={phone} /> : <Ctl id="next" filled phone={phone} />}
    </div>
  );
}

function CardHeader({ round0 }: { round0?: boolean }) {
  const st = useStore();
  const cb = byId.select.candidates[st.choice.select ?? 0];
  return (
    <div className="pi-cardhead">
      {cb.set === 'none' ? <input type="checkbox" aria-label="Select Goblin 2" defaultChecked /> : <Ctl id="select" />}
      <h3 className="pi-name">Goblin 2</h3>
      <span className="pi-marker" title="Alias Players see: Sneaky one"><Ic id="alias" size={st.size - 4} /> Sneaky one</span>
      <span className="pi-marker" title="Hidden from Players"><Ic id="hidden" size={st.size - 4} /></span>
      <a className="pi-link" href="#statblock" aria-label="Goblin stat block" title="Stat block">
        <Ic id="statblock" size={st.size - 2} />{st.variant !== 'a' && <span>Stat block</span>}
      </a>
      <span className="pi-spacer" />
      <label className="pi-inline" title="Armor Class">
        <Ic id="ac" size={st.size - 2} /><span className="pi-inline__k">AC</span><input defaultValue="15" size={2} aria-label="AC" />
      </label>
      <label className="pi-inline" title="Initiative">
        <Ic id="initiative" size={st.size - 2} /><span className="pi-inline__k">Init</span>
        <input defaultValue={round0 ? '' : '14'} placeholder="—" size={2} aria-label="Initiative" />
      </label>
      {round0 && (
        <span className="pi-ties">
          <Ctl id="tieup" /><Ctl id="tiedown" />
        </span>
      )}
    </div>
  );
}

function CreatureToolbar({ phone }: { phone?: boolean }) {
  return (
    <div className={`pi-ctoolbar ${phone ? 'pi-ctoolbar--phone' : ''}`}>
      <div className="pi-hp">
        <span className="pi-hp__lead"><Ic id="hp" /><span>HP</span></span>
        <Ctl id="minus" /><input defaultValue="" placeholder="7 / 7" size={4} aria-label="Damage or heal" /><Ctl id="heal" />
        <Ctl id="roll" />
      </div>
      <Ctl id="conditions" phone={phone} />
      <Ctl id="notes" phone={phone} />
      <Ctl id="spells" phone={phone} />
      <Ctl id="more" phone={phone} />
    </div>
  );
}

function Pips() {
  return (
    <div className="pi-pips" aria-label="Level 1 spell slots: 2 of 4 available">
      <span className="pi-pips__k">1st</span>
      <span className="pi-pip pi-pip--on" /><span className="pi-pip pi-pip--on" /><span className="pi-pip" /><span className="pi-pip" />
    </div>
  );
}

function Card({ phone, round0 }: { phone?: boolean; round0?: boolean }) {
  return (
    <div className="pi-card">
      <div className="pi-banner">▶ NOW · Goblin 2's turn</div>
      <CardHeader round0={round0} />
      {!round0 && <CreatureToolbar phone={phone} />}
      {!round0 && <Pips />}
    </div>
  );
}

function CreateRow() {
  return (
    <div className="pi-create">
      <label className="pi-field pi-field--grow">
        <span className="pi-field__k">Name</span>
        <span className="pi-field__box"><input placeholder="Goblin" aria-label="Name" /><Ctl id="monster" /></span>
      </label>
      <label className="pi-field"><span className="pi-field__k">Initiative</span><span className="pi-field__box"><input placeholder="+2" size={3} /><Ctl id="roll" /></span></label>
      <label className="pi-field"><span className="pi-field__k">HP</span><span className="pi-field__box"><input placeholder="2d6" size={4} /><Ctl id="roll" /></span></label>
      <label className="pi-field"><span className="pi-field__k">×</span><input defaultValue="3" size={2} /></label>
      <button type="button" className="pi-btn pi-btn--ghost">More options <Ic id="expand" size={16} /></button>
      <Ctl id="add" filled />
    </div>
  );
}

function MoreOptions() {
  const st = useStore();
  const sw = byId.rolleach.candidates[st.choice.rolleach ?? 0];
  return (
    <div className="pi-more">
      {['Roll HP for each', 'Roll initiative for each'].map((t) => (
        <label key={t} className="pi-switch">
          <input type="checkbox" role="switch" defaultChecked={t.startsWith('Roll HP')} />
          {sw.set !== 'none' && <Ic id="rolleach" size={st.size - 2} />}
          <span>{t}</span>
        </label>
      ))}
      <label className="pi-field"><span className="pi-field__k"><Ic id="alias" size={14} /> Alias Players see</span><input placeholder="Hooded figure" /></label>
    </div>
  );
}

function Round0Bar() {
  return (
    <div className="pi-round0">
      <span>2 Creatures have no initiative</span>
      <Ctl id="rollrest" />
    </div>
  );
}

function SelectionBar({ phone }: { phone?: boolean }) {
  return (
    <div className="pi-selbar">
      <strong>3 selected</strong>
      <span className="pi-hp pi-hp--mini"><Ic id="hp" /><Ctl id="minus" /><input size={3} aria-label="Damage selected" /><Ctl id="heal" /></span>
      <Ctl id="conditions" phone={phone} />
      <Ctl id="shown" phone={phone} />
      <Ctl id="remove" phone={phone} />
      <span className="pi-spacer" />
      <Ctl id="clearsel" />
    </div>
  );
}

function Menu({ title, items }: { title: string; items: { id: string; text?: string; danger?: boolean; sub?: React.ReactNode }[] }) {
  return (
    <div className="pi-menu" role="menu" aria-label={title}>
      <div className="pi-menu__title">{title}</div>
      {items.map((i) => (
        <div key={i.id + (i.text ?? '')} role="menuitem" className={`pi-menu__item ${i.danger ? 'pi-menu__item--danger' : ''}`}>
          <Ic id={i.id} /> <span>{i.text ?? byId[i.id].label}</span>
          {i.sub}
        </div>
      ))}
    </div>
  );
}

function ThemeChoices() {
  const st = useStore();
  return (
    <span className="pi-seg">
      {(['Monitor', 'Sun', 'Moon'] as const).map((n, k) => (
        <span key={n} className={`pi-seg__b ${k === 0 ? 'pi-seg__b--on' : ''}`} title={['System', 'Light', 'Dark'][k]}>
          <Glyph set="lucide" name={n} size={16} stroke={st.stroke} />
        </span>
      ))}
    </span>
  );
}

function SharePopover() {
  return (
    <div className="pi-popover">
      <div className="pi-popover__row"><Ic id="live" /> <strong>Live</strong> · 4 Players watching</div>
      <div className="pi-popover__link"><code>battle.example/#k3f…</code><Ctl id="copy" /></div>
      <div className="pi-popover__row">
        <Ctl id="suspended" text="Suspend" />
        <Ctl id="stop" />
      </div>
      <div className="pi-notice"><Ic id="problem" size={16} /> Connection lost, retrying…</div>
    </div>
  );
}

/* ---------- the sheet ---------- */

function Row({ c }: { c: Concept }) {
  const st = useStore();
  const chosen = st.choice[c.id] ?? 0;
  const labelled = showLabel(c.kind, st.variant);
  return (
    <tr>
      <td>{c.current ? <><CurrentIcon name={c.current} /><code className="pi-code">{c.current}</code></> : <em className="pi-muted">new</em>}</td>
      <td><strong>{c.label}</strong><div className="pi-muted pi-small">{c.where}</div></td>
      <td>
        <div className="pi-cands">
          {c.candidates.map((cand, k) => (
            <button
              key={cand.name + k}
              type="button"
              className={`pi-cand ${k === chosen ? 'pi-cand--on' : ''}`}
              aria-pressed={k === chosen}
              onClick={() => set({ choice: { ...st.choice, [c.id]: k } })}
              title={cand.note}
            >
              <Glyph set={cand.set} name={cand.name} size={st.size} stroke={st.stroke} />
              <span className="pi-small">
                {cand.set === 'gi' ? `game-icons ${cand.name}` : cand.set === 'none' ? 'no icon' : cand.name}
              </span>
              {cand.note && <span className="pi-small pi-muted">{cand.note}</span>}
            </button>
          ))}
        </div>
      </td>
      <td><span className={`pi-kind pi-kind--${c.kind}`}>{c.kind}</span></td>
      <td className="pi-small">{labelled ? 'icon + label' : 'icon only, tooltip + aria-label'}</td>
    </tr>
  );
}

function Sheet({ title, rows }: { title: string; rows: Concept[] }) {
  return (
    <section className="pi-section">
      <h2>{title}</h2>
      <table className="pi-table">
        <thead><tr><th>Today</th><th>Concept</th><th>Candidates (first = proposal; click to try)</th><th>Kind</th><th>In this variant</th></tr></thead>
        <tbody>{rows.map((c) => <Row key={c.id} c={c} />)}</tbody>
      </table>
    </section>
  );
}

function copyChoices() {
  const lines = ALL.map((c) => {
    const k = store.choice[c.id] ?? 0;
    const cand = c.candidates[k];
    return `${c.label}: ${cand.set === 'gi' ? 'game-icons ' : ''}${cand.name}${k ? ' (changed)' : ''}`;
  });
  const text = `Variant ${store.variant.toUpperCase()} (${VNAME[store.variant]}), stroke ${store.stroke}, size ${store.size}px\n${lines.join('\n')}`;
  navigator.clipboard.writeText(text);
}

function Switcher() {
  const st = useStore();
  const cycle = (d: number) => set({ variant: VARIANTS[(VARIANTS.indexOf(st.variant) + d + VARIANTS.length) % VARIANTS.length] });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, [contenteditable]')) return;
      if (e.key === 'ArrowLeft') cycle(-1);
      if (e.key === 'ArrowRight') cycle(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className="pi-switcher" aria-label="Prototype controls">
      <button type="button" onClick={() => cycle(-1)} aria-label="Previous variant">←</button>
      <span className="pi-switcher__v">{st.variant.toUpperCase()} · {VNAME[st.variant]}</span>
      <button type="button" onClick={() => cycle(1)} aria-label="Next variant">→</button>
      <span className="pi-switcher__sep" />
      stroke {STROKES.map((s) => <button key={s} type="button" aria-pressed={st.stroke === s} onClick={() => set({ stroke: s })}>{s}</button>)}
      <span className="pi-switcher__sep" />
      size {SIZES.map((s) => <button key={s} type="button" aria-pressed={st.size === s} onClick={() => set({ size: s })}>{s}</button>)}
      <span className="pi-switcher__sep" />
      {SCHEMES.map((s) => <button key={s} type="button" aria-pressed={st.scheme === s} onClick={() => set({ scheme: s })}>{s}</button>)}
      <span className="pi-switcher__sep" />
      <button type="button" onClick={copyChoices}>Copy choices</button>
    </div>
  );
}

export default function PrototypeIcons() {
  const [, force] = useState(0);
  useEffect(() => {
    // Tome tokens, scoped to this page so the old theme prototype's skin.css stays out.
    const tome = tokensRaw.match(/:root\[data-proto-theme='b'\]\s*\{[\s\S]*?\n\}/)![0].replace(/^:root\[data-proto-theme='b'\]/, '.pi-page, .pi-switcher');
    const style = document.createElement('style');
    style.textContent = tome;
    document.head.appendChild(style);
    document.documentElement.style.colorScheme = 'light dark';
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Source+Sans+3:wght@400;600;700&display=swap';
    document.head.appendChild(link);
    force(1);
  }, []);
  return (
    <div className="pi-page">
      <header className="pi-head">
        <h1>Icon mapping sheet</h1>
        <p className="pi-muted">
          PROTOTYPE for “Which icon replaces each current icon, and where do icons gain labels?”. Tome theme. Switch the
          labelling rule, stroke and size in the bar at the bottom; click a candidate to try it in every mock-up.
        </p>
      </header>

      <section className="pi-section">
        <h2>In place: laptop</h2>
        <div className="pi-frame">
          <BattleToolbar />
          <div className="pi-split">
            <Card />
            <div className="pi-stack">
              <SharePopover />
            </div>
          </div>
          <SelectionBar />
          <CreateRow />
          <MoreOptions />
          <div className="pi-split">
            <Menu
              title="Battle menu"
              items={[
                { id: 'save' }, { id: 'load' }, { id: 'rules' },
                { id: 'theme', sub: <ThemeChoices /> },
                { id: 'info' },
                { id: 'remove', text: 'Clear battle', danger: true },
              ]}
            />
            <Menu
              title="HP menu"
              items={[{ id: 'down' }, { id: 'stabilize' }, { id: 'hpshown' }]}
            />
            <Menu
              title="More (Goblin 2)"
              items={[{ id: 'shown' }, { id: 'hidden' }, { id: 'lock' }, { id: 'remove', danger: true }]}
            />
          </div>
        </div>
      </section>

      <section className="pi-section">
        <h2>Round 0</h2>
        <div className="pi-frame">
          <BattleToolbar round0 />
          <Round0Bar />
          <Card round0 />
        </div>
      </section>

      <section className="pi-section">
        <h2>On a phone (375px)</h2>
        <div className="pi-phone">
          <BattleToolbar phone />
          <Card phone />
          <SelectionBar phone />
        </div>
      </section>

      <Sheet title="Every current icon" rows={CURRENT} />
      <Sheet title="New concepts the reworked flows need" rows={NEW} />

      <section className="pi-section pi-small pi-muted">
        game-icons.net glyphs by Delapouite and Lorc, CC BY 3.0. Lucide, ISC.
      </section>
      <Switcher />
    </div>
  );
}
