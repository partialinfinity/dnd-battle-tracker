// PROTOTYPE (throwaway, branch prototype/creature-card). Never merged.
//
// Question (wayfinder ticket #71): how do the reworked Creature card, the
// selection bar and the create-creature row look and behave, in the Tome theme,
// on a laptop and on a phone? The flows are decided (#67), as are the theme
// (#63), the Active Creature treatment (#65, "Banner + quiet rail") and the
// icons (#69). This settles how they look and feel, not what they do.
//
// One screen at /?cards (dev only, `npm run prototype:cards`), with in-memory
// stub state: no relay, no storage, no real battle engine. It stands alone,
// not inside the real app, because the flows it shows (initiative typed on the
// card, the HP field, selection damage, Alias) don't exist in the app yet.
//
// Three layouts, switchable with ?variant=a|b|c (the floating bar, or ← →):
//   A  Stacked cards: today's card shape, reorganised. Create row on top,
//      round-0 strip above the list, selection bar under the battle toolbar.
//   B  Ledger rows: a table, one line per Creature, column headers. The toolbar
//      opens as a drawer under the row. Create is the table's last (entry) row;
//      the selection bar floats as a pill at the bottom.
//   C  Split tiles: a big initiative medallion, a big HP block that holds the
//      HP field. Create is a composer docked at the bottom; the battle toolbar
//      itself turns into the selection bar.
// The bar also switches Laptop / Phone, Round 0 / In a round, the scheme, and
// resets the stub battle. Switching layout keeps the battle, to compare like
// with like. "State" (bottom left) shows the whole stub state.
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  Activity,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Download,
  Drama,
  Ellipsis,
  Eye,
  EyeOff,
  Heart,
  HeartCrack,
  HeartPulse,
  Lock,
  LockOpen,
  Menu,
  Minus,
  Monitor,
  Moon,
  NotebookPen,
  Plus,
  Radio,
  RotateCcw,
  ScrollText,
  Search,
  Shield,
  Sun,
  Swords,
  Trash,
  Upload,
  WandSparkles,
  X,
} from 'lucide-react';
import { GI } from '../prototype-icons/gameIcons';
import tokensRaw from '../prototype-theme/tokens.css?raw';
import '../prototype-theme/switcher.css';
import './cards.css';

export function isPrototypeCards() {
  return import.meta.env.DEV && new URLSearchParams(window.location.search).has('cards');
}

/* ---------- icons ---------- */

const I = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const;
function Gi({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} fill="currentColor" aria-hidden="true">
      {GI[name].d.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
const play = (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
    <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" />
  </svg>
);

/* ---------- stub battle ---------- */

type Slot = { label: string; total: number; used: number; kind: 'slot' | 'day' };
type Creature = {
  id: string;
  name: string;
  alias: string;
  init: number | null;
  mod: number;
  order: number; // sorts ties and Creatures still missing initiative
  hp: number;
  maxHp: number;
  temp: number;
  ac: number;
  conditions: string[];
  notes: string;
  slots: Slot[];
  alive: boolean;
  hidden: boolean;
  locked: boolean;
  hpShown: boolean;
  srd: boolean;
};
type Battle = { round: number; activeId: string | null; creatures: Creature[]; selected: string[] };

let counter = 100;
const LEVELS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];
const CONDITIONS = [
  'Blinded',
  'Charmed',
  'Deafened',
  'Exhaustion',
  'Frightened',
  'Grappled',
  'Incapacitated',
  'Invisible',
  'Paralyzed',
  'Petrified',
  'Poisoned',
  'Prone',
  'Restrained',
  'Stunned',
  'Unconscious',
];

function mk(p: Partial<Creature> & { name: string }): Creature {
  counter += 1;
  return {
    id: `c${counter}`,
    alias: '',
    init: null,
    mod: 0,
    order: counter,
    hp: 10,
    maxHp: 10,
    temp: 0,
    ac: 12,
    conditions: [],
    notes: '',
    slots: [],
    alive: true,
    hidden: false,
    locked: false,
    hpShown: false,
    srd: false,
    ...p,
  };
}

function seed(preset: Preset): Battle {
  const r0 = preset === 'round0';
  const cs = [
    mk({ name: 'Aelar', init: 18, mod: 3, hp: 31, maxHp: 31, ac: 16, locked: true }),
    mk({ name: 'Brakka', init: r0 ? null : 12, mod: 1, hp: r0 ? 38 : 0, maxHp: 38, ac: 18, locked: true, alive: true, conditions: r0 ? [] : ['Unconscious'] }),
    mk({ name: 'Goblin #1', init: r0 ? null : 15, mod: 2, hp: r0 ? 7 : 0, maxHp: 7, ac: 15, srd: true, alive: r0, conditions: r0 ? [] : ['Unconscious'] }),
    mk({ name: 'Goblin #2', init: r0 ? null : 15, mod: 2, hp: 7, maxHp: 7, ac: 15, srd: true, conditions: r0 ? [] : ['Prone'] }),
    mk({ name: 'Ghost', alias: 'Mysterious glowing shape', init: 14, mod: 1, hp: r0 ? 45 : 30, maxHp: 45, ac: 11, srd: true }),
    mk({
      name: 'Mage',
      init: 14,
      mod: 2,
      hp: r0 ? 40 : 17,
      maxHp: 40,
      ac: 12,
      srd: true,
      hpShown: true,
      notes: 'Counterspell ready',
      slots: [
        { label: '1st', total: 4, used: r0 ? 0 : 2, kind: 'slot' },
        { label: '2nd', total: 3, used: r0 ? 0 : 1, kind: 'slot' },
        { label: '3rd', total: 3, used: 0, kind: 'slot' },
        { label: '4th', total: 3, used: 0, kind: 'slot' },
        { label: '5th', total: 1, used: 0, kind: 'slot' },
        { label: 'Misty Step', total: 1, used: r0 ? 0 : 1, kind: 'day' },
      ],
    }),
    mk({ name: 'Owlbear', init: r0 ? null : 9, mod: 1, hp: r0 ? 59 : 13, maxHp: 59, ac: 13, srd: true, hidden: true, conditions: r0 ? [] : ['Grappled'] }),
  ];
  const b: Battle = { round: r0 ? 0 : 2, activeId: null, creatures: cs, selected: [] };
  if (!r0) b.activeId = sortC(cs)[2].id; // Goblin #2's turn; Ghost is up next
  return b;
}

const sortC = (cs: Creature[]) =>
  [...cs].sort(
    (a, b) =>
      Number(a.init == null) - Number(b.init == null) ||
      (b.init ?? 0) - (a.init ?? 0) ||
      a.order - b.order,
  );

function rollExpr(raw: string): { total: number; detail: string } | null {
  const s = raw.replace(/\s/g, '').toLowerCase();
  if (!s) return null;
  if (/^[+-]?\d+$/.test(s)) return { total: Number(s), detail: s };
  const m = s.match(/^(\d*)d(\d+)([+-]\d+)?$/);
  if (!m) return null;
  const n = Number(m[1] || 1);
  const d = Number(m[2]);
  const k = Number(m[3] || 0);
  const rolls = Array.from({ length: Math.min(n, 50) }, () => 1 + Math.floor(Math.random() * d));
  const total = Math.max(0, rolls.reduce((a, x) => a + x, 0) + k);
  return { total, detail: `${s}: ${rolls.join('+')}${k ? (k > 0 ? `+${k}` : k) : ''}` };
}

type HealthState = 'down' | 'stable' | 'critical' | 'injured' | 'hurt' | 'fine';
function healthState(c: Creature): HealthState {
  if (!c.alive) return 'down';
  if (c.conditions.includes('Unconscious') || c.hp === 0) return 'stable';
  if (c.hp < c.maxHp / 4) return 'critical';
  if (c.hp < c.maxHp / 2) return 'injured';
  if (c.hp < c.maxHp) return 'hurt';
  return 'fine';
}

type TurnPosition = 'done' | 'active' | 'next' | 'todo';

/* ---------- prototype controls ---------- */

const VARIANTS = ['a', 'b', 'c'] as const;
type Variant = (typeof VARIANTS)[number];
const VNAME: Record<Variant, string> = { a: 'Stacked cards', b: 'Ledger rows', c: 'Split tiles' };
type Device = 'laptop' | 'phone';
type Preset = 'round0' | 'round';
const SCHEMES = ['system', 'light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];
const FONTS =
  'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Source+Sans+3:wght@400;600;700&display=swap';

/* ---------- context ---------- */

type CreateForm = {
  name: string;
  init: string;
  hp: string;
  ac: string;
  qty: string;
  alias: string;
  rollEachInit: boolean;
  rollEachHp: boolean;
  more: boolean;
};
const BLANK: CreateForm = { name: '', init: '', hp: '', ac: '', qty: '1', alias: '', rollEachInit: true, rollEachHp: false, more: false };

type Api = ReturnType<typeof useBattleApi>;
const Ctx = createContext<Api>(null!);
const useApi = () => useContext(Ctx);

function useBattleApi(b: Battle, setB: (b: Battle) => void, variant: Variant, device: Device, scheme: Scheme, setScheme: (s: Scheme) => void, reset: () => void) {
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [pendingFocus, setPendingFocus] = useState<string | null>(null);
  const [create, setCreate] = useState<CreateForm>(BLANK);
  const [createOpen, setCreateOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    if (!pendingFocus) return;
    const el = document.querySelector<HTMLElement>(`[data-focus-key="${pendingFocus}"]`);
    if (el) {
      el.focus();
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    setPendingFocus(null);
  }, [pendingFocus, b]);

  const sorted = sortC(b.creatures);
  const activeIndex = sorted.findIndex((c) => c.id === b.activeId);
  const pos: Record<string, TurnPosition> = {};
  sorted.forEach((c, i) => {
    if (activeIndex < 0) pos[c.id] = 'todo';
    else if (i === activeIndex) pos[c.id] = 'active';
    else if (sorted.length > 1 && i === (activeIndex + 1) % sorted.length) pos[c.id] = 'next';
    else pos[c.id] = i < activeIndex ? 'done' : 'todo';
  });
  const missing = sorted.filter((c) => c.init == null);
  const tieGroups = new Map<number, string[]>();
  sorted.forEach((c) => {
    if (c.init == null) return;
    tieGroups.set(c.init, [...(tieGroups.get(c.init) ?? []), c.id]);
  });

  const each = (ids: string[], f: (c: Creature) => Creature, extra: Partial<Battle> = {}) =>
    setB({ ...b, ...extra, creatures: b.creatures.map((c) => (ids.includes(c.id) ? f(c) : c)) });

  const hurt = (c: Creature, n: number): Creature => {
    const t = Math.min(c.temp, n);
    const hp = Math.max(0, c.hp - (n - t));
    if (hp === 0 && c.alive)
      return { ...c, temp: c.temp - t, hp, alive: false, conditions: [...new Set([...c.conditions, 'Unconscious'])] };
    return { ...c, temp: c.temp - t, hp };
  };
  const heal = (c: Creature, n: number): Creature => {
    const hp = Math.min(c.maxHp, c.hp + n);
    if (hp > 0 && (!c.alive || c.conditions.includes('Unconscious')))
      return { ...c, hp, alive: true, conditions: c.conditions.filter((x) => x !== 'Unconscious') };
    return { ...c, hp };
  };

  const act = {
    /** Round 0: Enter/Tab on an initiative field. Re-sorts, focus jumps on. */
    commitInit(id: string, raw: string, jump = true) {
      const r = rollExpr(raw);
      if (!r) return false;
      counter += 1;
      const creatures = b.creatures.map((c) => (c.id === id ? { ...c, init: r.total, order: counter } : c));
      setB({ ...b, creatures });
      if (jump) {
        const next = sortC(creatures).find((c) => c.init == null);
        setPendingFocus(next ? `init:${next.id}` : 'start');
      }
      return true;
    },
    setNum(id: string, key: 'init' | 'ac' | 'maxHp' | 'temp', v: number) {
      each([id], (c) => {
        if (key === 'maxHp') return { ...c, maxHp: Math.max(1, v), hp: Math.min(c.hp, Math.max(1, v)) };
        if (key === 'init') {
          counter += 1;
          return { ...c, init: v, order: counter };
        }
        return { ...c, [key]: v };
      });
    },
    swap(id: string, dir: -1 | 1) {
      const c = b.creatures.find((x) => x.id === id)!;
      const group = tieGroups.get(c.init!)!;
      const j = group.indexOf(id) + dir;
      if (j < 0 || j >= group.length) return;
      const other = b.creatures.find((x) => x.id === group[j])!;
      setB({
        ...b,
        creatures: b.creatures.map((x) =>
          x.id === id ? { ...x, order: other.order } : x.id === other.id ? { ...x, order: c.order } : x,
        ),
      });
      setPendingFocus(`tie:${id}:${dir}`);
    },
    rollRest() {
      setB({
        ...b,
        creatures: b.creatures.map((c) => (c.init == null ? { ...c, init: 1 + Math.floor(Math.random() * 20) + c.mod } : c)),
      });
      setPendingFocus('start');
    },
    start() {
      if (missing.length) {
        setPendingFocus(`init:${missing[0].id}`);
        return;
      }
      setB({ ...b, round: 1, activeId: sorted[0]?.id ?? null });
      setCreateOpen(false);
    },
    next() {
      if (!sorted.length) return;
      const i = (activeIndex + 1) % sorted.length;
      setB({ ...b, activeId: sorted[i].id, round: i === 0 ? b.round + 1 : b.round });
    },
    hp(ids: string[], n: number, isHeal: boolean) {
      each(ids, (c) => (isHeal ? heal(c, n) : hurt(c, n)));
    },
    patch(ids: string[], p: Partial<Creature>) {
      each(ids, (c) => ({ ...c, ...p }));
    },
    toggleCond(ids: string[], cond: string) {
      const sel = b.creatures.filter((c) => ids.includes(c.id));
      const all = sel.every((c) => c.conditions.includes(cond));
      each(ids, (c) => ({
        ...c,
        conditions: all ? c.conditions.filter((x) => x !== cond) : [...new Set([...c.conditions, cond])],
      }));
    },
    downOrStab(ids: string[]) {
      const sel = b.creatures.filter((c) => ids.includes(c.id));
      const allDown = sel.every((c) => !c.alive);
      each(ids, (c) =>
        allDown
          ? { ...c, alive: true }
          : { ...c, alive: false, hp: 0, conditions: [...new Set([...c.conditions, 'Unconscious'])] },
      );
    },
    remove(ids: string[]) {
      const gone = b.creatures.filter((c) => ids.includes(c.id) && !c.locked).map((c) => c.id);
      const creatures = b.creatures.filter((c) => !gone.includes(c.id));
      setB({
        ...b,
        creatures,
        selected: b.selected.filter((x) => !gone.includes(x)),
        activeId: gone.includes(b.activeId ?? '') ? (sortC(creatures)[0]?.id ?? null) : b.activeId,
      });
    },
    pip(id: string, si: number, spend: boolean) {
      each([id], (c) => ({
        ...c,
        slots: c.slots.map((s, i) => (i === si ? { ...s, used: Math.max(0, Math.min(s.total, s.used + (spend ? 1 : -1))) } : s)),
      }));
    },
    setSlotTotal(id: string, label: string, total: number) {
      each([id], (c) => {
        const has = c.slots.some((s) => s.label === label);
        const t = Math.max(0, Math.min(9, total));
        const slots = has
          ? c.slots.map((s) => (s.label === label ? { ...s, total: t, used: Math.min(s.used, t) } : s))
          : [...c.slots, { label, total: t, used: 0, kind: 'slot' as const }];
        const order = (s: Slot) => (s.kind === 'day' ? 99 : LEVELS.indexOf(s.label));
        return { ...c, slots: slots.filter((s) => s.total > 0).sort((x, y) => order(x) - order(y)) };
      });
    },
    toggleSelect(id: string) {
      setB({ ...b, selected: b.selected.includes(id) ? b.selected.filter((x) => x !== id) : [...b.selected, id] });
    },
    clearSel() {
      setB({ ...b, selected: [] });
    },
    add(f: CreateForm) {
      const qty = Math.max(1, Math.min(20, parseInt(f.qty, 10) || 1));
      const initOnce = rollExpr(f.init);
      const hpOnce = rollExpr(f.hp);
      const mod = Number(f.init.replace(/\s/g, '').match(/d\d+([+-]\d+)$/)?.[1] ?? 0);
      const made: Creature[] = [];
      for (let i = 0; i < qty; i += 1) {
        const init = (f.rollEachInit && qty > 1 ? rollExpr(f.init) : initOnce)?.total ?? null;
        const hp = (f.rollEachHp && qty > 1 ? rollExpr(f.hp) : hpOnce)?.total ?? 10;
        const n = qty > 1 ? ` #${i + 1}` : '';
        made.push(
          mk({
            name: `${f.name.trim()}${n}`,
            alias: f.alias.trim() ? `${f.alias.trim()}${n}` : '',
            init,
            mod,
            hp,
            maxHp: hp,
            ac: rollExpr(f.ac)?.total ?? 10,
          }),
        );
      }
      setB({ ...b, creatures: [...b.creatures, ...made] });
    },
  };

  return {
    b,
    sorted,
    pos,
    missing,
    tieGroups,
    variant,
    device,
    phone: device === 'phone',
    scheme,
    setScheme,
    reset,
    focusedId,
    setFocusedId,
    setPendingFocus,
    showToolbar: (id: string) => id === b.activeId || id === focusedId,
    act,
    create,
    setCreate,
    createOpen,
    setCreateOpen,
    sheetOpen,
    setSheetOpen,
  };
}

/* ---------- shared bits (each layout arranges them its own way) ---------- */

/** A roving-focus toolbar: ← → Home End move between [data-tb] controls. */
function onToolbarKey(e: ReactKeyboardEvent<HTMLElement>) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  const t = e.target as HTMLElement;
  if (t.tagName === 'INPUT' && (t as HTMLInputElement).value) return;
  if (t.closest('[role=dialog]')) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-tb]')].filter((x) => !x.closest('[role=dialog]'));
  const i = items.indexOf(document.activeElement as HTMLElement);
  if (i < 0) return;
  const j =
    e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
  items[j].focus();
  e.preventDefault();
  e.stopPropagation();
}

function Pop({
  icon,
  label,
  showLabel = true,
  align = 'start',
  className = '',
  badge,
  children,
}: {
  icon: ReactNode;
  label: string;
  showLabel?: boolean;
  align?: 'start' | 'end' | 'up';
  className?: string;
  badge?: ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const down = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        ref.current?.querySelector<HTMLElement>('[data-tb], button')?.focus();
      }
    };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div className={`pc-pop ${className}`} ref={ref}>
      <button
        type="button"
        data-tb
        className={`pc-tb ${showLabel ? '' : 'pc-tb--icon'}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={showLabel ? undefined : label}
        title={label}
        onClick={() => setOpen((o) => !o)}
      >
        {icon}
        {showLabel && <span className="pc-tb--lbl">{label}</span>}
        {badge}
      </button>
      {open && (
        <div className={`pc-pop--panel pc-pop--${align}`} role="dialog" aria-label={label}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function TurnRail({ pos }: { pos: TurnPosition }) {
  return (
    <div className={`pc-rail pc-rail--${pos}`} aria-hidden="true">
      <span className="pc-rail--dot" />
      {pos === 'next' && (
        <span className="pc-rail--lbl">
          Up
          <br />
          next
        </span>
      )}
    </div>
  );
}

function Banner() {
  return (
    <div className="pc-banner" aria-hidden="true">
      {play}
      <span>Now</span>
      <span className="pc-banner--sub">their turn</span>
    </div>
  );
}

function SelectBox({ c }: { c: Creature }) {
  const { b, act } = useApi();
  return (
    <input
      type="checkbox"
      className="pc-check"
      checked={b.selected.includes(c.id)}
      onChange={() => act.toggleSelect(c.id)}
      aria-label={`Select ${c.name}`}
    />
  );
}

function NameBlock({ c, big }: { c: Creature; big?: boolean }) {
  return (
    <div className={`pc-name ${big ? 'pc-name--big' : ''}`}>
      <span className="pc-name--row">
        <span className="pc-name--txt">{c.name}</span>
        {c.hidden && (
          <span className="pc-mark" title="Hidden from Players">
            <EyeOff {...I} size={16} />
            <span className="pc-sr">Hidden from Players</span>
          </span>
        )}
        {c.locked && (
          <span className="pc-mark" title="Locked">
            <Lock {...I} size={15} />
            <span className="pc-sr">Locked</span>
          </span>
        )}
      </span>
      {c.alias && (
        <span className="pc-alias" title="Alias: the name Players see">
          <Drama {...I} size={14} />
          Players see “{c.alias}”
        </span>
      )}
    </div>
  );
}

function StatLink({ c }: { c: Creature }) {
  const href = `https://www.dndbeyond.com/search?q=${encodeURIComponent(c.name.replace(/ #\d+$/, ''))}`;
  return (
    <a className="pc-ib pc-statlink" href={href} target="_blank" rel="noreferrer" title={c.srd ? 'Stat block' : 'Search D&D Beyond'}>
      <ScrollText {...I} size={18} />
      <span className="pc-sr">{c.srd ? `${c.name} stat block` : `Search D&D Beyond for ${c.name}`} (opens in a new tab)</span>
    </a>
  );
}

function InlineNum({
  label,
  value,
  onCommit,
  disabledWhy,
  icon,
  className = '',
}: {
  label: string;
  value: number | null;
  onCommit: (v: number) => void;
  disabledWhy?: string;
  icon?: ReactNode;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState('');
  const commit = () => {
    const r = rollExpr(v);
    if (r) onCommit(r.total);
    setEditing(false);
  };
  if (editing)
    return (
      <span className={`pc-inl pc-inl--editing ${className}`}>
        {icon}
        <span className="pc-inl--k">{label}</span>
        <input
          autoFocus
          className="pc-inl--in"
          aria-label={label}
          value={v}
          size={3}
          onChange={(e) => setV(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
      </span>
    );
  return (
    <button
      type="button"
      className={`pc-inl ${className}`}
      aria-disabled={disabledWhy ? true : undefined}
      title={disabledWhy ?? `Edit ${label}`}
      aria-label={`${label} ${value ?? 'not set'}${disabledWhy ? `. ${disabledWhy}` : ', edit'}`}
      onClick={() => {
        if (disabledWhy) return;
        setV(value == null ? '' : String(value));
        setEditing(true);
      }}
    >
      {icon}
      <span className="pc-inl--k">{label}</span>
      <span className="pc-inl--v">{value ?? '—'}</span>
    </button>
  );
}

function TieArrows({ c }: { c: Creature }) {
  const { tieGroups, act } = useApi();
  const group = c.init == null ? undefined : tieGroups.get(c.init);
  if (!group || group.length < 2) return null;
  const i = group.indexOf(c.id);
  return (
    <span className="pc-tie" role="group" aria-label={`Tied on ${c.init}`}>
      <span className="pc-tie--k" aria-hidden="true">
        tie
      </span>
      <button
        type="button"
        className="pc-ib pc-ib--sm"
        data-focus-key={`tie:${c.id}:-1`}
        aria-label={`Move ${c.name} up the tie`}
        title="Goes earlier"
        disabled={i === 0}
        onClick={() => act.swap(c.id, -1)}
      >
        <ChevronUp {...I} size={16} />
      </button>
      <button
        type="button"
        className="pc-ib pc-ib--sm"
        data-focus-key={`tie:${c.id}:1`}
        aria-label={`Move ${c.name} down the tie`}
        title="Goes later"
        disabled={i === group.length - 1}
        onClick={() => act.swap(c.id, 1)}
      >
        <ChevronDown {...I} size={16} />
      </button>
    </span>
  );
}

/** Round 0: initiative typed straight on the card. */
function InitField({ c, big, hideLabel }: { c: Creature; big?: boolean; hideLabel?: boolean }) {
  const { act } = useApi();
  const [v, setV] = useState(c.init == null ? '' : String(c.init));
  const committed = useRef(v);
  useEffect(() => {
    const s = c.init == null ? '' : String(c.init);
    setV(s);
    committed.current = s;
  }, [c.init]);
  const dirty = v.trim() !== '' && v.trim() !== committed.current;
  return (
    <span className={`pc-initf ${big ? 'pc-initf--big' : ''}`} data-missing={c.init == null}>
      {!hideLabel && <span className="pc-initf--k" aria-hidden="true">Init</span>}
      <input
        data-focus-key={`init:${c.id}`}
        aria-label={`Initiative for ${c.name}`}
        aria-describedby={c.init == null ? `miss-${c.id}` : undefined}
        value={v}
        size={big ? 3 : 4}
        placeholder={c.mod >= 0 ? `+${c.mod}` : String(c.mod)}
        onChange={(e) => setV(e.target.value)}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) && dirty) {
            committed.current = v.trim();
            if (act.commitInit(c.id, v)) e.preventDefault();
          }
        }}
        onBlur={() => {
          if (dirty) {
            committed.current = v.trim();
            act.commitInit(c.id, v, false);
          }
        }}
      />
      {c.init == null && (
        <span className="pc-badge" id={`miss-${c.id}`}>
          Initiative?
        </span>
      )}
      <TieArrows c={c} />
    </span>
  );
}

function InitShown({ c, className, big }: { c: Creature; className?: string; big?: boolean }) {
  const { b, act } = useApi();
  if (b.round === 0) return <InitField c={c} big={big} />;
  return (
    <span className="pc-initwrap">
      <InlineNum
        className={className}
        label="Init"
        value={c.init}
        onCommit={(v) => act.setNum(c.id, 'init', v)}
        disabledWhy={c.id === b.activeId ? "The Active Creature's initiative can't change mid-turn" : undefined}
      />
      <TieArrows c={c} />
    </span>
  );
}

function HpBar({ c, size = 'md' }: { c: Creature; size?: 'sm' | 'md' | 'lg' }) {
  const pct = c.maxHp ? Math.max(0, Math.min(100, (c.hp / c.maxHp) * 100)) : 0;
  return (
    <div
      className={`pc-hpbar pc-hpbar--${size}`}
      style={{ '--pct': `${pct}%` } as React.CSSProperties}
      role="img"
      aria-label={`${c.hp} of ${c.maxHp} hit points${c.temp ? `, ${c.temp} temporary` : ''}`}
    >
      <span className="pc-hpbar--txt">
        <b>{c.hp}</b>
        <span className="pc-hpbar--max">/{c.maxHp}</span>
        {c.temp ? <span className="pc-temp"> +{c.temp} temp</span> : null}
      </span>
    </div>
  );
}

function Conds({ c }: { c: Creature }) {
  const { act } = useApi();
  const shown = c.conditions.filter((x) => !(x === 'Unconscious' && !c.alive));
  if (!shown.length) return null;
  return (
    <ul className="pc-conds" aria-label="Conditions">
      {shown.map((x) => (
        <li key={x}>
          <span className="pc-chip">
            {x}
            <button type="button" className="pc-chip--x" aria-label={`Remove ${x}`} onClick={() => act.toggleCond([c.id], x)}>
              <X {...I} size={13} />
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Pips({ c }: { c: Creature }) {
  const { act } = useApi();
  if (!c.slots.length) return null;
  return (
    <div className="pc-pips" role="group" aria-label="Spell slots and per-day spells">
      {c.slots.map((s, si) => (
        <span className="pc-pipgroup" key={s.label} data-kind={s.kind}>
          <span className="pc-piplabel" aria-hidden="true">
            {s.label}
          </span>
          {Array.from({ length: s.total }, (_, k) => {
            const avail = k < s.total - s.used;
            return (
              <button
                key={k}
                type="button"
                className="pc-pip"
                data-avail={avail}
                aria-pressed={!avail}
                aria-label={`${s.kind === 'slot' ? `${s.label} level slot` : s.label} ${k + 1} of ${s.total}, ${avail ? 'available, use it' : 'spent, restore it'}`}
                title={avail ? 'Tap to use' : 'Tap to restore'}
                onClick={() => act.pip(c.id, si, avail)}
              />
            );
          })}
        </span>
      ))}
    </div>
  );
}

/** HP field: type a number or dice. Enter damages, Shift+Enter or + heals. */
function HpField({ ids, who, menuFor, big }: { ids: string[]; who: string; menuFor?: Creature; big?: boolean }) {
  const { act, phone } = useApi();
  const [v, setV] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(''), 3500);
    return () => clearTimeout(t);
  }, [msg]);
  const apply = (isHeal: boolean) => {
    const r = rollExpr(v);
    if (!r) {
      setMsg('Type a number or dice, like 2d6+3');
      return;
    }
    act.hp(ids, r.total, isHeal);
    setMsg(`${isHeal ? 'Healed' : 'Damaged'} ${r.total}${r.detail !== String(r.total) ? ` (${r.detail})` : ''}`);
    setV('');
  };
  return (
    <div className={`pc-hpf ${big ? 'pc-hpf--big' : ''}`}>
      <Heart {...I} size={18} className="pc-hpf--glyph" />
      <button type="button" data-tb className="pc-ib" aria-label={`Damage ${who}`} title="Damage (Enter)" onClick={() => apply(false)}>
        <Minus {...I} />
      </button>
      <input
        data-tb
        aria-label={`Hit points for ${who}: amount or dice`}
        placeholder={phone ? 'HP' : 'HP ±'}
        value={v}
        size={5}
        inputMode="text"
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            apply(e.shiftKey);
          }
        }}
      />
      <button type="button" data-tb className="pc-ib" aria-label={`Heal ${who}`} title="Heal (Shift+Enter)" onClick={() => apply(true)}>
        <Plus {...I} />
      </button>
      {menuFor && <HpMenu c={menuFor} />}
      <span className="pc-hpf--msg" role="status">
        {msg}
      </span>
    </div>
  );
}

function HpMenu({ c }: { c: Creature }) {
  const { act } = useApi();
  return (
    <Pop icon={<ChevronDown {...I} />} label="Hit point options" showLabel={false} className="pc-pop--hp">
      {() => (
        <div className="pc-menu">
          <div className="pc-menu--row">
            <InlineNum label="Temp HP" value={c.temp} onCommit={(v) => act.setNum(c.id, 'temp', v)} />
            <InlineNum label="Max HP" value={c.maxHp} onCommit={(v) => act.setNum(c.id, 'maxHp', v)} />
          </div>
          <button type="button" className="pc-menu--item" onClick={() => act.downOrStab([c.id])}>
            {c.alive ? <HeartCrack {...I} /> : <HeartPulse {...I} />}
            {c.alive ? 'Down' : 'Stabilize'}
          </button>
          <label className="pc-switch">
            <input type="checkbox" role="switch" checked={c.hpShown} onChange={() => act.patch([c.id], { hpShown: !c.hpShown })} />
            HP shown to Players
          </label>
        </div>
      )}
    </Pop>
  );
}

function ConditionsPop({ ids, showLabel = true, align }: { ids: string[]; showLabel?: boolean; align?: 'start' | 'end' | 'up' }) {
  const { b, act } = useApi();
  const sel = b.creatures.filter((c) => ids.includes(c.id));
  return (
    <Pop icon={<Activity {...I} />} label="Conditions" showLabel={showLabel} align={align}>
      {() => (
        <div className="pc-condgrid" role="group" aria-label={ids.length > 1 ? `Conditions for ${ids.length} Creatures` : 'Conditions'}>
          {CONDITIONS.map((x) => {
            const all = sel.length > 0 && sel.every((c) => c.conditions.includes(x));
            const some = !all && sel.some((c) => c.conditions.includes(x));
            return (
              <button key={x} type="button" className="pc-condopt" aria-pressed={all} data-some={some} onClick={() => act.toggleCond(ids, x)}>
                {x}
              </button>
            );
          })}
        </div>
      )}
    </Pop>
  );
}

function NotesPop({ c, showLabel = true, align }: { c: Creature; showLabel?: boolean; align?: 'start' | 'end' | 'up' }) {
  const { act } = useApi();
  return (
    <Pop
      icon={<NotebookPen {...I} />}
      label="Notes"
      showLabel={showLabel}
      align={align}
      badge={c.notes ? <span className="pc-dotbadge" aria-label="has notes" /> : undefined}
    >
      {() => (
        <label className="pc-fld pc-notes">
          <span>Notes for {c.name}</span>
          <textarea rows={4} value={c.notes} onChange={(e) => act.patch([c.id], { notes: e.target.value })} />
        </label>
      )}
    </Pop>
  );
}

function SpellsPop({ c, showLabel = true, align }: { c: Creature; showLabel?: boolean; align?: 'start' | 'end' | 'up' }) {
  const { act } = useApi();
  return (
    <Pop icon={<WandSparkles {...I} />} label="Spellcasting" showLabel={showLabel} align={align}>
      {() => (
        <div className="pc-steppers">
          <p className="pc-help">Slots per level. Use and restore them with the dots on the card.</p>
          {LEVELS.map((lvl) => {
            const s = c.slots.find((x) => x.label === lvl);
            const t = s?.total ?? 0;
            return (
              <div className="pc-stepper" key={lvl} role="group" aria-label={`${lvl} level slots`}>
                <span className="pc-stepper--k">{lvl}</span>
                <button type="button" className="pc-ib pc-ib--sm" aria-label={`Fewer ${lvl} level slots`} disabled={t === 0} onClick={() => act.setSlotTotal(c.id, lvl, t - 1)}>
                  <Minus {...I} size={16} />
                </button>
                <output className="pc-stepper--v">{t}</output>
                <button type="button" className="pc-ib pc-ib--sm" aria-label={`More ${lvl} level slots`} onClick={() => act.setSlotTotal(c.id, lvl, t + 1)}>
                  <Plus {...I} size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Pop>
  );
}

function MorePop({ c, align = 'end' }: { c: Creature; align?: 'start' | 'end' | 'up' }) {
  const { act } = useApi();
  const [alias, setAlias] = useState(c.alias);
  return (
    <Pop icon={<Ellipsis {...I} />} label="More" showLabel={false} align={align}>
      {(close) => (
        <div className="pc-menu">
          <button type="button" className="pc-menu--item" onClick={() => act.patch([c.id], { locked: !c.locked })}>
            {c.locked ? <LockOpen {...I} /> : <Lock {...I} />}
            {c.locked ? 'Unlock' : 'Lock'}
          </button>
          <button type="button" className="pc-menu--item" onClick={() => act.patch([c.id], { hidden: !c.hidden })}>
            {c.hidden ? <Eye {...I} /> : <EyeOff {...I} />}
            {c.hidden ? 'Show to Players' : 'Hide from Players'}
          </button>
          <button type="button" className="pc-menu--item" onClick={() => act.patch([c.id], { hpShown: !c.hpShown })}>
            <Heart {...I} />
            {c.hpShown ? 'Hide HP from Players' : 'Show HP to Players'}
          </button>
          <label className="pc-fld">
            <span>
              <Drama {...I} size={14} /> Alias <small>(what Players see)</small>
            </span>
            <input
              value={alias}
              placeholder="Mysterious glowing shape"
              onChange={(e) => setAlias(e.target.value)}
              onBlur={() => act.patch([c.id], { alias: alias.trim() })}
              onKeyDown={(e) => e.key === 'Enter' && act.patch([c.id], { alias: alias.trim() })}
            />
          </label>
          <button
            type="button"
            className="pc-menu--item pc-menu--danger"
            aria-disabled={c.locked || undefined}
            title={c.locked ? 'Unlock to remove' : undefined}
            onClick={() => {
              if (c.locked) return;
              close();
              act.remove([c.id]);
            }}
          >
            <Trash {...I} />
            Remove
          </button>
        </div>
      )}
    </Pop>
  );
}

/** The creature toolbar: HP field · Conditions · Notes · Spellcasting · More. */
function CreatureToolbar({ c, hideHp, className = '' }: { c: Creature; hideHp?: boolean; className?: string }) {
  return (
    <div className={`pc-ctb ${className}`} role="toolbar" aria-label={`${c.name} actions`} onKeyDown={onToolbarKey}>
      {!hideHp && <HpField ids={[c.id]} who={c.name} menuFor={c} />}
      <ConditionsPop ids={[c.id]} />
      <NotesPop c={c} />
      <SpellsPop c={c} />
      <MorePop c={c} />
    </div>
  );
}

function SelectionActions({ compact }: { compact?: boolean }) {
  const { b, act, phone } = useApi();
  const ids = b.selected;
  const sel = b.creatures.filter((c) => ids.includes(c.id));
  const allDown = sel.length > 0 && sel.every((c) => !c.alive);
  const allLocked = sel.every((c) => c.locked);
  const allHidden = sel.every((c) => c.hidden);
  const lockedCount = sel.filter((c) => c.locked).length;
  const quiet = compact || phone;
  const secondary = (
    <>
      <button type="button" className="pc-menu--item" onClick={() => act.downOrStab(ids)}>
        {allDown ? <HeartPulse {...I} /> : <HeartCrack {...I} />}
        {allDown ? 'Stabilize' : 'Down'}
      </button>
      <button type="button" className="pc-menu--item" onClick={() => act.patch(ids, { locked: !allLocked })}>
        {allLocked ? <LockOpen {...I} /> : <Lock {...I} />}
        {allLocked ? 'Unlock' : 'Lock'}
      </button>
      <button type="button" className="pc-menu--item" onClick={() => act.patch(ids, { hidden: !allHidden })}>
        {allHidden ? <Eye {...I} /> : <EyeOff {...I} />}
        {allHidden ? 'Show to Players' : 'Hide from Players'}
      </button>
      <button type="button" className="pc-menu--item pc-menu--danger" onClick={() => act.remove(ids)}>
        <Trash {...I} />
        Remove{lockedCount ? ` (${lockedCount} locked stay)` : ''}
      </button>
    </>
  );
  return (
    <div className="pc-selacts" role="toolbar" aria-label={`${ids.length} selected`} onKeyDown={onToolbarKey}>
      <span className="pc-selcount" aria-live="polite">
        <b>{ids.length}</b> selected
      </span>
      <HpField ids={ids} who={`${ids.length} selected`} />
      <ConditionsPop ids={ids} showLabel={!phone} align={compact ? 'up' : 'start'} />
      {quiet ? (
        <Pop icon={<Ellipsis {...I} />} label="More for selected" showLabel={false} align={compact ? 'up' : 'end'}>
          {() => <div className="pc-menu">{secondary}</div>}
        </Pop>
      ) : (
        <div className="pc-selacts--inline">{secondary}</div>
      )}
      <button type="button" data-tb className="pc-tb pc-tb--icon" aria-label="Clear selection" title="Clear selection" onClick={act.clearSel}>
        <X {...I} />
      </button>
    </div>
  );
}

function CreateFields({ layout }: { layout: 'row' | 'entry' | 'dock' | 'sheet' }) {
  const { create: f, setCreate, act, setPendingFocus } = useApi();
  const [err, setErr] = useState('');
  const set = (p: Partial<CreateForm>) => setCreate({ ...f, ...p });
  const more = f.more || (parseInt(f.qty, 10) || 1) > 1;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) {
      setErr('Give the Creature a name');
      setPendingFocus('create-name');
      return;
    }
    setErr('');
    act.add(f);
    setCreate({ ...BLANK, more: f.more, rollEachInit: f.rollEachInit, rollEachHp: f.rollEachHp });
    setPendingFocus('create-name');
  };
  return (
    <form className={`pc-create pc-create--l-${layout}`} onSubmit={submit} aria-label="Add Creature" noValidate>
      <div className="pc-create--row">
        <label className="pc-fld pc-fld--name">
          <span>Name</span>
          <span className="pc-fld--box">
            <Gi name="dragon-head" size={18} />
            <input
              data-focus-key="create-name"
              value={f.name}
              placeholder="Name, or search SRD monsters"
              aria-invalid={!!err || undefined}
              aria-describedby={err ? 'create-err' : undefined}
              onChange={(e) => set({ name: e.target.value })}
            />
          </span>
        </label>
        <label className="pc-fld pc-fld--num">
          <span>Init</span>
          <input value={f.init} placeholder="1d20+2" size={6} onChange={(e) => set({ init: e.target.value })} />
        </label>
        <label className="pc-fld pc-fld--num">
          <span>HP</span>
          <input value={f.hp} placeholder="2d6" size={5} onChange={(e) => set({ hp: e.target.value })} />
        </label>
        <label className="pc-fld pc-fld--num pc-fld--xs">
          <span>AC</span>
          <input value={f.ac} placeholder="12" size={3} onChange={(e) => set({ ac: e.target.value })} />
        </label>
        <label className="pc-fld pc-fld--num pc-fld--xs">
          <span>Qty</span>
          <span className="pc-fld--box">
            <span aria-hidden="true">×</span>
            <input value={f.qty} inputMode="numeric" size={2} onChange={(e) => set({ qty: e.target.value })} />
          </span>
        </label>
        <button type="submit" className="pc-addbtn">
          <Plus {...I} />
          Add
        </button>
      </div>
      {err && (
        <p className="pc-err" id="create-err" role="alert">
          {err}
        </p>
      )}
      <div className="pc-create--foot">
        <button type="button" className="pc-disclose" aria-expanded={more} onClick={() => set({ more: !more })}>
          <ChevronDown {...I} size={16} />
          More options
        </button>
        <span className="pc-help">
          Dice work: <code>1d20+2</code> · <code>2d8+4</code>
        </span>
      </div>
      {more && (
        <div className="pc-create--more">
          <label className="pc-switch">
            <input type="checkbox" role="switch" checked={f.rollEachInit} onChange={() => set({ rollEachInit: !f.rollEachInit })} />
            Roll initiative for each
          </label>
          <label className="pc-switch">
            <input type="checkbox" role="switch" checked={f.rollEachHp} onChange={() => set({ rollEachHp: !f.rollEachHp })} />
            Roll HP for each
          </label>
          <label className="pc-fld pc-fld--alias">
            <span>
              <Drama {...I} size={14} /> Alias <small>(what Players see, numbered with Qty)</small>
            </span>
            <input value={f.alias} placeholder="Mysterious glowing shape" onChange={(e) => set({ alias: e.target.value })} />
          </label>
        </div>
      )}
    </form>
  );
}

function AddCreatureButton({ className = '' }: { className?: string }) {
  const { phone, setSheetOpen, setCreateOpen, setPendingFocus } = useApi();
  return (
    <button
      type="button"
      className={`pc-addcreature ${className}`}
      onClick={() => {
        if (phone) setSheetOpen(true);
        else setCreateOpen(true);
        setPendingFocus('create-name');
      }}
    >
      <Plus {...I} />
      Add Creature
    </button>
  );
}

function FoldButton() {
  const { b, setCreateOpen } = useApi();
  if (b.round === 0) return null;
  return (
    <button type="button" className="pc-ib pc-fold" aria-label="Close Add Creature" title="Close" onClick={() => setCreateOpen(false)}>
      <X {...I} />
    </button>
  );
}

function RollRestButton({ compact }: { compact?: boolean }) {
  const { missing, act, b } = useApi();
  if (b.round !== 0) return null;
  return (
    <button type="button" className="pc-tb" disabled={!missing.length} onClick={act.rollRest} title="Roll initiative for every Creature still missing one">
      <Gi name="dice-twenty-faces-twenty" />
      <span className="pc-tb--lbl">{compact ? 'Roll rest' : 'Roll the rest'}</span>
    </button>
  );
}

function BattleMenu() {
  const { scheme, setScheme, reset } = useApi();
  const icon: Record<Scheme, ReactNode> = { system: <Monitor {...I} />, light: <Sun {...I} />, dark: <Moon {...I} /> };
  return (
    <Pop icon={<Menu {...I} />} label="Battle menu" showLabel={false}>
      {(close) => (
        <div className="pc-menu">
          <button type="button" className="pc-menu--item">
            <Search {...I} />
            Search rules
          </button>
          <button type="button" className="pc-menu--item">
            <Download {...I} />
            Save battle
          </button>
          <button type="button" className="pc-menu--item">
            <Upload {...I} />
            Load battle
          </button>
          <button
            type="button"
            className="pc-menu--item"
            onClick={() => {
              close();
              reset();
            }}
          >
            <RotateCcw {...I} />
            Reset battle
          </button>
          <div className="pc-menu--theme" role="radiogroup" aria-label="Theme">
            {SCHEMES.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={scheme === s} onClick={() => setScheme(s)}>
                {icon[s]}
                <span>{s[0].toUpperCase() + s.slice(1)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Pop>
  );
}

function Stat({ k, v, className = '' }: { k: string; v: ReactNode; className?: string }) {
  return (
    <span className={`pc-stat ${className}`}>
      <span className="pc-stat--k">{k}</span>
      <span className="pc-stat--v">{v}</span>
    </span>
  );
}

function Primary() {
  const { b, missing, act, phone } = useApi();
  if (b.round === 0)
    return (
      <button type="button" className="pc-primary" data-focus-key="start" onClick={act.start} aria-describedby={missing.length ? 'start-why' : undefined}>
        <Swords {...I} />
        <span>{missing.length ? `Start (${missing.length} missing)` : 'Start battle'}</span>
        {missing.length > 0 && (
          <span className="pc-sr" id="start-why">
            Takes you to the first Creature missing initiative
          </span>
        )}
      </button>
    );
  return (
    <button type="button" className="pc-primary" onClick={act.next}>
      <span>{phone ? 'Next' : 'Next turn'}</span>
      <ArrowRight {...I} />
    </button>
  );
}

function BattleToolbar({ selectionMode, rollRest }: { selectionMode?: boolean; rollRest?: boolean }) {
  const { b, sorted, phone } = useApi();
  const active = sorted.find((c) => c.id === b.activeId);
  const secs = Math.max(0, (b.round - 1) * sorted.length + Math.max(0, sorted.findIndex((c) => c.id === b.activeId))) * 6;
  const turnVal = b.round === 0 ? '—' : active?.name ?? '—';
  if (selectionMode)
    return (
      <header className="pc-bt pc-bt--sel">
        <SelectionActions />
        <span className="pc-spacer" />
        {!phone && <Stat k="Round" v={b.round || '—'} />}
        {!phone && <Stat k="Turn" v={turnVal} />}
      </header>
    );
  return (
    <header className="pc-bt">
      <BattleMenu />
      {!phone && <Stat k="Creatures" v={sorted.length} />}
      <Stat k="Round" v={b.round || '—'} />
      <Stat k="Turn" v={turnVal} className="pc-stat--turn" />
      {!phone && <Stat k="Time" v={b.round ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : '—'} />}
      <span className="pc-spacer" />
      <button type="button" className="pc-tb" title="Sharing (stub)">
        <Radio {...I} />
        <span className="pc-tb--lbl">Share</span>
      </button>
      {rollRest && <RollRestButton compact={phone} />}
      <Primary />
    </header>
  );
}

/**
 * Which card has focus: the toolbar shows on it and on the Active Creature.
 * Switched on click (after the press) or on keyboard focus, never on mousedown:
 * folding the old card's toolbar mid-press moves the card under the pointer.
 */
function useCardFocus(c: Creature) {
  const { setFocusedId } = useApi();
  return {
    onClick: () => setFocusedId(c.id),
    onFocusCapture: (e: React.FocusEvent) => {
      if ((e.target as HTMLElement).matches(':focus-visible')) setFocusedId(c.id);
    },
  };
}

function cardLabel(c: Creature, pos: TurnPosition) {
  return `${c.name}${pos === 'active' ? ', active creature' : ''}${!c.alive ? ', down' : ''}`;
}

/* ================= A · Stacked cards ================= */

function CardA({ c }: { c: Creature }) {
  const api = useApi();
  const pos = api.pos[c.id];
  const active = pos === 'active';
  const focus = useCardFocus(c);
  return (
    <article className="pc-card pcA-card" data-health={healthState(c)} data-turn={pos} data-round0={api.b.round === 0} aria-label={cardLabel(c, pos)} {...focus}>
      {active && <Banner />}
      <div className="pcA-head">
        <SelectBox c={c} />
        <NameBlock c={c} />
        <StatLink c={c} />
        <span className="pc-spacer" />
        <InlineNum className="pcA-chip" icon={<Shield {...I} size={16} />} label="AC" value={c.ac} onCommit={(v) => api.act.setNum(c.id, 'ac', v)} />
        <InitShown c={c} className="pcA-chip" />
      </div>
      <HpBar c={c} />
      {(c.conditions.length > 0 || c.slots.length > 0) && (
        <div className="pcA-extras">
          <Conds c={c} />
          <Pips c={c} />
        </div>
      )}
      {api.showToolbar(c.id) && <CreatureToolbar c={c} className="pcA-tb" />}
    </article>
  );
}

function Round0Strip() {
  const { b, missing, sorted } = useApi();
  if (b.round !== 0) return null;
  return (
    <div className="pcA-r0">
      <span>
        <b>Initiative</b> · {sorted.length - missing.length} of {sorted.length} set
      </span>
      <span className="pc-help">Type a number or dice. Enter or Tab moves to the next one missing.</span>
      <span className="pc-spacer" />
      <RollRestButton />
    </div>
  );
}

function VariantA() {
  const api = useApi();
  const folded = api.b.round >= 1 && !api.createOpen;
  return (
    <>
      <BattleToolbar />
      {api.b.selected.length > 0 && (
        <div className="pcA-selbar" role="region" aria-label="Selection">
          <SelectionActions />
        </div>
      )}
      <main className="pc-main">
        <div className="pcA-createwrap">
          {api.phone || folded ? (
            <AddCreatureButton />
          ) : (
            <div className="pc-card pcA-createcard">
              <FoldButton />
              <CreateFields layout="row" />
            </div>
          )}
        </div>
        <Round0Strip />
        <ol className="pc-list" aria-label="Creatures">
          {api.sorted.map((c) => (
            <li key={c.id} className="pc-item" data-turn={api.pos[c.id]}>
              <TurnRail pos={api.pos[c.id]} />
              <CardA c={c} />
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}

/* ================= B · Ledger rows ================= */

function RowB({ c }: { c: Creature }) {
  const api = useApi();
  const pos = api.pos[c.id];
  const active = pos === 'active';
  const focus = useCardFocus(c);
  return (
    <article className="pc-card pcB-row" data-health={healthState(c)} data-turn={pos} aria-label={cardLabel(c, pos)} {...focus}>
      {active && <Banner />}
      <div className="pcB-grid">
        <span className="pcB-c pcB-c--sel">
          <SelectBox c={c} />
        </span>
        <span className="pcB-c pcB-c--init">
          {api.b.round === 0 ? <InitField c={c} hideLabel /> : <InitShown c={c} className="pcB-num" />}
        </span>
        <span className="pcB-c pcB-c--name">
          <NameBlock c={c} />
          <StatLink c={c} />
          <Pips c={c} />
        </span>
        <span className="pcB-c pcB-c--ac">
          <InlineNum className="pcB-num" label="AC" value={c.ac} onCommit={(v) => api.act.setNum(c.id, 'ac', v)} />
        </span>
        <span className="pcB-c pcB-c--hp">
          <HpBar c={c} size="sm" />
        </span>
        <span className="pcB-c pcB-c--cond">
          <Conds c={c} />
        </span>
      </div>
      {api.showToolbar(c.id) && <CreatureToolbar c={c} className="pcB-drawer" />}
    </article>
  );
}

function VariantB() {
  const api = useApi();
  const folded = api.b.round >= 1 && !api.createOpen;
  return (
    <>
      <BattleToolbar />
      <main className="pc-main">
        <div className="pcB-table">
          <div className="pcB-head" aria-hidden={api.phone || undefined}>
            <span className="pcB-c pcB-c--sel" />
            <span className="pcB-c pcB-c--init">
              Init
              {api.b.round === 0 && (
                <span className="pcB-headcount">
                  {api.sorted.length - api.missing.length}/{api.sorted.length}
                </span>
              )}
            </span>
            <span className="pcB-c pcB-c--name">Creature</span>
            <span className="pcB-c pcB-c--ac">AC</span>
            <span className="pcB-c pcB-c--hp">HP</span>
            <span className="pcB-c pcB-c--cond">Conditions</span>
          </div>
          {api.b.round === 0 && (
            <div className="pcB-r0">
              <RollRestButton />
              <span className="pc-help">Type in the Init column; Enter or Tab jumps to the next one missing.</span>
            </div>
          )}
          <ol className="pc-list pcB-list" aria-label="Creatures">
            {api.sorted.map((c) => (
              <li key={c.id} className="pc-item" data-turn={api.pos[c.id]}>
                <TurnRail pos={api.pos[c.id]} />
                <RowB c={c} />
              </li>
            ))}
          </ol>
          <div className="pcB-entrywrap">
            {api.phone || folded ? (
              <AddCreatureButton className="pcB-addrow" />
            ) : (
              <div className="pc-card pcB-entry">
                <FoldButton />
                <CreateFields layout="entry" />
              </div>
            )}
          </div>
        </div>
      </main>
      {api.b.selected.length > 0 && (
        <div className="pcB-selpill" role="region" aria-label="Selection">
          <SelectionActions compact />
        </div>
      )}
    </>
  );
}

/* ================= C · Split tiles ================= */

function TileC({ c }: { c: Creature }) {
  const api = useApi();
  const pos = api.pos[c.id];
  const active = pos === 'active';
  const focus = useCardFocus(c);
  const tb = api.showToolbar(c.id);
  return (
    <article className="pc-card pcC-tile" data-health={healthState(c)} data-turn={pos} data-tb={tb} aria-label={cardLabel(c, pos)} {...focus}>
      {active && <Banner />}
      <div className="pcC-grid">
        <div className="pcC-medal">
          {api.b.round === 0 ? (
            <InitField c={c} big hideLabel />
          ) : (
            <>
              <InlineNum
                className="pcC-bignum"
                label="Init"
                value={c.init}
                onCommit={(v) => api.act.setNum(c.id, 'init', v)}
                disabledWhy={active ? "The Active Creature's initiative can't change mid-turn" : undefined}
              />
              <TieArrows c={c} />
            </>
          )}
        </div>
        <div className="pcC-body">
          <div className="pcC-head">
            <SelectBox c={c} />
            <NameBlock c={c} big />
            <StatLink c={c} />
          </div>
          <Conds c={c} />
          <Pips c={c} />
        </div>
        <div className="pcC-hp">
          <div className="pcC-hptop">
            <InlineNum className="pcC-ac" icon={<Shield {...I} size={16} />} label="AC" value={c.ac} onCommit={(v) => api.act.setNum(c.id, 'ac', v)} />
            <span className="pcC-hpnum">
              <b>{c.hp}</b>
              <span>/{c.maxHp}</span>
              {c.temp ? <span className="pc-temp"> +{c.temp}</span> : null}
            </span>
          </div>
          <HpBar c={c} size="sm" />
          {tb && (
            <div role="toolbar" aria-label={`${c.name} hit points`} onKeyDown={onToolbarKey}>
              <HpField ids={[c.id]} who={c.name} menuFor={c} />
            </div>
          )}
        </div>
      </div>
      {tb && <CreatureToolbar c={c} hideHp className="pcC-tb" />}
    </article>
  );
}

function VariantC() {
  const api = useApi();
  const folded = api.b.round >= 1 && !api.createOpen;
  return (
    <>
      <BattleToolbar selectionMode={api.b.selected.length > 0} rollRest />
      <main className="pc-main pcC-main">
        <ol className="pc-list" aria-label="Creatures">
          {api.sorted.map((c) => (
            <li key={c.id} className="pc-item" data-turn={api.pos[c.id]}>
              <TurnRail pos={api.pos[c.id]} />
              <TileC c={c} />
            </li>
          ))}
        </ol>
      </main>
      <div className="pcC-dock" data-folded={api.phone || folded}>
        {api.phone || folded ? (
          <AddCreatureButton className="pcC-fab" />
        ) : (
          <div className="pcC-dockin">
            <FoldButton />
            <CreateFields layout="dock" />
          </div>
        )}
      </div>
    </>
  );
}

/* ---------- phone bottom sheet ---------- */

function Sheet() {
  const { sheetOpen, setSheetOpen, phone } = useApi();
  useEffect(() => {
    if (!sheetOpen) return undefined;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setSheetOpen(false);
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [sheetOpen, setSheetOpen]);
  if (!sheetOpen || !phone) return null;
  return (
    <div className="pc-sheet-back" onMouseDown={() => setSheetOpen(false)}>
      <div className="pc-sheet" role="dialog" aria-modal="true" aria-label="Add Creature" onMouseDown={(e) => e.stopPropagation()}>
        <span className="pc-sheet--grab" aria-hidden="true" />
        <div className="pc-sheet--head">
          <h2>Add Creature</h2>
          <button type="button" className="pc-ib" aria-label="Close" onClick={() => setSheetOpen(false)}>
            <X {...I} />
          </button>
        </div>
        <CreateFields layout="sheet" />
      </div>
    </div>
  );
}

/* ---------- state readout + switcher (not part of any design) ---------- */

function StatePanel() {
  const { b, sorted, focusedId, variant, device } = useApi();
  const lines = [
    `variant ${variant} · ${device} · round ${b.round}`,
    `active ${b.creatures.find((c) => c.id === b.activeId)?.name ?? '—'} · focused ${b.creatures.find((c) => c.id === focusedId)?.name ?? '—'}`,
    `selected [${b.selected.map((id) => b.creatures.find((c) => c.id === id)?.name).join(', ')}]`,
    ...sorted.map(
      (c) =>
        `${String(c.init ?? '?').padStart(3)}  ${c.name.padEnd(10)} ${c.hp}/${c.maxHp}${c.temp ? `+${c.temp}` : ''} AC${c.ac}${c.alive ? '' : ' DOWN'}${c.hidden ? ' hidden' : ''}${c.locked ? ' locked' : ''}${c.alias ? ` alias="${c.alias}"` : ''}${c.conditions.length ? ` [${c.conditions.join(',')}]` : ''}${c.slots.length ? ` slots ${c.slots.map((s) => `${s.label}:${s.total - s.used}/${s.total}`).join(' ')}` : ''}`,
    ),
  ];
  return (
    <details className="pc-state">
      <summary>State</summary>
      <pre>{lines.join('\n')}</pre>
    </details>
  );
}

function Switcher({
  variant,
  setVariant,
  device,
  setDevice,
  preset,
  setPreset,
  scheme,
  setScheme,
}: {
  variant: Variant;
  setVariant: (v: Variant) => void;
  device: Device;
  setDevice: (d: Device) => void;
  preset: Preset;
  setPreset: (p: Preset) => void;
  scheme: Scheme;
  setScheme: (s: Scheme) => void;
}) {
  const step = (d: number) => setVariant(VARIANTS[(VARIANTS.indexOf(variant) + d + VARIANTS.length) % VARIANTS.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const widgets = 'input, textarea, select, [contenteditable], [role=toolbar], [role=dialog], [role=radiogroup], [role=group]';
      if (t.closest(widgets) && !t.closest('.proto-switcher')) return;
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className="proto-switcher" role="toolbar" aria-label="Prototype switcher">
      <button type="button" onClick={() => step(-1)} aria-label="Previous layout">
        ←
      </button>
      <span className="proto-switcher--label">
        {variant.toUpperCase()} · {VNAME[variant]}
      </span>
      <button type="button" onClick={() => step(1)} aria-label="Next layout">
        →
      </button>
      <span className="proto-switcher--sep" />
      <button type="button" aria-pressed={device === 'laptop'} onClick={() => setDevice('laptop')}>
        Laptop
      </button>
      <button type="button" aria-pressed={device === 'phone'} onClick={() => setDevice('phone')}>
        Phone
      </button>
      <span className="proto-switcher--sep" />
      <button type="button" aria-pressed={preset === 'round0'} onClick={() => setPreset('round0')} title="Reset to a battle in round 0">
        Round 0
      </button>
      <button type="button" aria-pressed={preset === 'round'} onClick={() => setPreset('round')} title="Reset to a battle mid-round">
        In a round
      </button>
      <span className="proto-switcher--sep" />
      {SCHEMES.map((s) => (
        <button key={s} type="button" aria-pressed={scheme === s} onClick={() => setScheme(s)}>
          {s[0].toUpperCase() + s.slice(1)}
        </button>
      ))}
    </div>
  );
}

/* ---------- root ---------- */

const tome = tokensRaw
  .match(/:root\[data-proto-theme='b'\]\s*\{[\s\S]*?\n\}/)![0]
  .replace(/^:root\[data-proto-theme='b'\]/, '.pc-root');

export default function PrototypeCards() {
  const q = new URLSearchParams(window.location.search);
  const [variant, setVariant] = useState<Variant>(() =>
    (VARIANTS as readonly string[]).includes(q.get('variant') ?? '') ? (q.get('variant') as Variant) : 'a',
  );
  const [device, setDevice] = useState<Device>(q.get('device') === 'phone' ? 'phone' : 'laptop');
  const [preset, setPresetState] = useState<Preset>(q.get('preset') === 'round0' ? 'round0' : 'round');
  const [scheme, setSchemeState] = useState<Scheme>(() => {
    const s = localStorage.getItem('proto-scheme');
    return (SCHEMES as readonly string[]).includes(s ?? '') ? (s as Scheme) : 'system';
  });
  const [battle, setBattle] = useState<Battle>(() => seed(preset));

  const setScheme = (s: Scheme) => {
    localStorage.setItem('proto-scheme', s);
    setSchemeState(s);
  };
  const setPreset = (p: Preset) => {
    setPresetState(p);
    setBattle(seed(p));
  };
  const reset = () => setBattle(seed(preset));

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('variant', variant);
    url.searchParams.set('device', device);
    url.searchParams.set('preset', preset);
    window.history.replaceState(null, '', url);
  }, [variant, device, preset]);

  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONTS;
    document.head.append(link);
    const style = document.createElement('style');
    style.textContent = tome;
    document.head.append(style);
    document.title = 'PROTOTYPE · Creature card';
    return () => {
      link.remove();
      style.remove();
    };
  }, []);

  const api = useBattleApi(battle, setBattle, variant, device, scheme, setScheme, reset);
  const View = useMemo(() => ({ a: VariantA, b: VariantB, c: VariantC })[variant], [variant]);

  return (
    <Ctx.Provider value={api}>
      <div className="pc-root" style={{ colorScheme: scheme === 'system' ? 'light dark' : scheme }} data-variant={variant}>
        <div className={`pc-stage pc-stage--${device}`}>
          <div className="pc-screen">
            <View />
          </div>
          <Sheet />
        </div>
      </div>
      <StatePanel />
      <Switcher
        variant={variant}
        setVariant={setVariant}
        device={device}
        setDevice={setDevice}
        preset={preset}
        setPreset={setPreset}
        scheme={scheme}
        setScheme={setScheme}
      />
    </Ctx.Provider>
  );
}
