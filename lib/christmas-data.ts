/**
 * Christmas campaign: "Make a tree for someone".
 * Everything here mirrors the DIY tree board: the same six boxes of pieces, the
 * same recipe (3 big, 4 small, 3 charms, 1 friend) and the same four looks.
 */

export type ItemKind = 'big' | 'small' | 'charm' | 'friend';

/**
 * `few`: about six or less at the shop, or not counted yet. Shown as "Only a few".
 * `out`: sold out. Set it to take a piece out of the picker, the looks and saved
 * trees. Never delete the line itself: shared links count positions in this list.
 */
export type TreeItem = { id: string; name: string; kind: ItemKind; few?: boolean; out?: boolean };

// Matches the "What we have" board, checked 22 December 2026.
// Shared links store an item's index in this list, so only ever add to the END.
export const ITEMS: TreeItem[] = [
  { id: 'big-burgundy', name: 'Burgundy', kind: 'big' },
  { id: 'big-white', name: 'White', kind: 'big' },
  { id: 'big-brown', name: 'Brown', kind: 'big' },
  { id: 'big-pink', name: 'Pink', kind: 'big' },
  { id: 'big-patterned', name: 'Patterned burgundy', kind: 'big' },
  { id: 'big-gold', name: 'Extra large, gold lines', kind: 'big', few: true },
  { id: 'small-burgundy', name: 'Burgundy', kind: 'small' },
  { id: 'small-champagne', name: 'Champagne', kind: 'small' },
  { id: 'small-brown', name: 'Brown', kind: 'small' },
  { id: 'small-pink', name: 'Pink', kind: 'small' },
  { id: 'bell', name: 'Velvet bell', kind: 'charm', few: true },
  { id: 'velvet-star', name: 'Velvet star', kind: 'charm', few: true },
  { id: 'silver-star', name: 'Silver star', kind: 'charm', few: true },
  { id: 'boot', name: 'Silver boot', kind: 'charm', few: true },
  { id: 'candy-cane', name: 'Candy cane', kind: 'charm' },
  { id: 'donut', name: 'Blue donut', kind: 'charm', few: true },
  { id: 'acorn', name: 'Acorn', kind: 'charm', few: true },
  { id: 'reindeer', name: 'Glitter reindeer', kind: 'charm', few: true },
  { id: 'berries', name: 'Red berries', kind: 'charm' },
  { id: 'pine-cone', name: 'Pine cone', kind: 'charm', few: true },
  { id: 'white-bear', name: 'White bear', kind: 'friend', few: true },
  { id: 'white-deer', name: 'White deer', kind: 'friend', few: true },
  { id: 'yellow-teddy', name: 'Yellow teddy', kind: 'friend', few: true },
  { id: 'goggle-puppy', name: 'Goggle puppy', kind: 'friend', few: true },
  { id: 'santa-puppy', name: 'Santa puppy', kind: 'friend', few: true },
  { id: 'scarf-bunny', name: 'Scarf bunny', kind: 'friend', few: true },
  { id: 'white-bunny', name: 'White bunny', kind: 'friend', few: true },
  { id: 'grey-bear', name: 'Grey bear', kind: 'friend', few: true },
];

export const ITEM_BY_ID = new Map(ITEMS.map((i) => [i.id, i]));

export const RECIPE: Record<ItemKind, { max: number; label: string; one: string }> = {
  big: { max: 3, label: 'Big balls', one: 'big ball' },
  small: { max: 4, label: 'Small balls', one: 'small ball' },
  charm: { max: 3, label: 'Charms', one: 'charm' },
  friend: { max: 1, label: 'Friend', one: 'friend' },
};

export const WRAPS = [
  { id: 'burlap', name: 'Burlap' },
  { id: 'white', name: 'White wrap' },
] as const;
export const RIBBONS = [
  { id: 'velvet', name: 'Velvet bow' },
  { id: 'sheer', name: 'Sheer white bow' },
  { id: 'twine', name: 'Twine bow' },
] as const;
export const BACKDROPS = [
  { id: 'velvet', name: 'Velvet', from: '#7d1c3f', to: '#3d0a1e', stage: '#6b0d27', dark: true },
  { id: 'pine', name: 'Pine', from: '#2f5a44', to: '#132a1f', stage: '#ece6d8', dark: true },
  { id: 'snow', name: 'Snow', from: '#f3f6f8', to: '#c3cdd6', stage: '#ffffff', dark: false },
  { id: 'blue', name: 'Slow Drip blue', from: '#2f6a9b', to: '#0f3150', stage: '#ece6d8', dark: true },
] as const;

export type WrapId = (typeof WRAPS)[number]['id'];
export type RibbonId = (typeof RIBBONS)[number]['id'];
export type BackdropId = (typeof BACKDROPS)[number]['id'];

/** `u` is height up the foliage (0 pot, 1 tip). `a` is the angle around the trunk (0 front). */
export type Placed = { uid: string; id: string; u: number; a: number };

export type TreeState = {
  items: Placed[];
  wrap: WrapId;
  ribbon: RibbonId;
  backdrop: BackdropId;
  lights: boolean;
  garland: boolean;
  gems: boolean;
  to: string;
  from: string;
  wish: string;
};

/**
 * The wish travels inside the link. 500 Khmer letters make a link of about 2,400
 * characters, which still fits in one Telegram message (4,096).
 */
export const LIMITS = { name: 24, wish: 500 };

/** Where pieces go by default: big low, small high, friend at the front. */
export const SLOTS: Record<ItemKind, [number, number][]> = {
  big: [[0.13, -0.8], [0.185, 0.52], [0.37, -0.22]],
  small: [[0.055, 0.88], [0.52, -0.72], [0.535, 0.55], [0.72, 0.02]],
  charm: [[0.87, 0], [0.36, 0.78], [0.33, -1.02]],
  friend: [[0.1, -0.12]],
};

export type Look = {
  id: string;
  name: string;
  image: string;
  desc: string;
  friend: string;
  pot: string;
  items: string[];
  style: Pick<TreeState, 'wrap' | 'ribbon' | 'backdrop' | 'garland'>;
};

export const LOOKS: Look[] = [
  {
    id: 'burgundy',
    name: 'Burgundy Velvet',
    image: '/asset/christmas/look-burgundy.webp',
    desc: 'Burgundy balls, a bell, a star and berries.',
    friend: 'White bear',
    pot: 'White wrap, velvet bow',
    items: [
      'big-burgundy', 'big-patterned', 'big-gold',
      'small-burgundy', 'small-burgundy', 'small-burgundy', 'small-burgundy',
      'velvet-star', 'bell', 'berries', 'white-bear',
    ],
    style: { wrap: 'white', ribbon: 'velvet', backdrop: 'velvet', garland: false },
  },
  {
    id: 'snow',
    name: 'First Snow',
    image: '/asset/christmas/look-snow.webp',
    desc: 'White and champagne balls, silver stars and a boot.',
    friend: 'White deer',
    pot: 'Burlap, sheer white bow',
    items: [
      'big-white', 'big-white', 'big-white',
      'small-champagne', 'small-champagne', 'small-champagne', 'small-champagne',
      'silver-star', 'boot', 'silver-star', 'white-deer',
    ],
    style: { wrap: 'burlap', ribbon: 'sheer', backdrop: 'blue', garland: true },
  },
  {
    id: 'mocha',
    name: 'Mocha',
    image: '/asset/christmas/look-mocha.webp',
    desc: 'Brown velvet balls, pine cones and an acorn.',
    friend: 'Yellow teddy',
    pot: 'Burlap, twine bow',
    items: [
      'big-brown', 'big-brown', 'big-brown',
      'small-brown', 'small-brown', 'small-brown', 'small-brown',
      'pine-cone', 'acorn', 'pine-cone', 'yellow-teddy',
    ],
    style: { wrap: 'burlap', ribbon: 'twine', backdrop: 'pine', garland: false },
  },
  {
    id: 'pink',
    name: 'Pink Candy',
    image: '/asset/christmas/look-pink.webp',
    desc: 'Pink balls, candy canes and a blue donut.',
    friend: 'Scarf bunny',
    pot: 'Burlap, velvet bow',
    items: [
      'big-pink', 'big-pink', 'big-pink',
      'small-pink', 'small-pink', 'small-pink', 'small-pink',
      'candy-cane', 'donut', 'candy-cane', 'scarf-bunny',
    ],
    style: { wrap: 'burlap', ribbon: 'velvet', backdrop: 'snow', garland: false },
  },
];

let uidCounter = 0;
export const newUid = () => `p${++uidCounter}`;

/** Seats items in their default slots, in order. */
export function placeItems(ids: string[]): Placed[] {
  const used: Record<ItemKind, number> = { big: 0, small: 0, charm: 0, friend: 0 };
  return ids.flatMap((id) => {
    if (ITEM_BY_ID.get(id)?.out) return [];
    const kind = ITEM_BY_ID.get(id)?.kind;
    const slot = kind && SLOTS[kind][used[kind]++];
    return slot ? [{ uid: newUid(), id, u: slot[0], a: slot[1] }] : [];
  });
}

export const BARE_TREE: TreeState = {
  items: [],
  wrap: 'burlap',
  ribbon: 'velvet',
  backdrop: 'velvet',
  lights: false, // three sets at the shop, so not on every tree by default
  garland: false,
  gems: false,
  to: '',
  from: '',
  wish: '',
};

export function applyLook(state: TreeState, look: Look): TreeState {
  return { ...state, ...look.style, items: placeItems(look.items) };
}

export const countKind = (items: Placed[], kind: ItemKind) =>
  items.filter((p) => ITEM_BY_ID.get(p.id)?.kind === kind).length;

/** Your own saved tree, minus anything that has sold out since. */
export const dropSoldOut = (t: TreeState): TreeState =>
  ({ ...t, items: t.items.filter((p) => !ITEM_BY_ID.get(p.id)?.out) });

export type Tray = Pick<TreeState, 'wrap' | 'ribbon' | 'lights' | 'garland' | 'gems'> & { ids: string[] };

/** What to put on the tray, for the customer's list and the team's booking message. */
export function trayRows(t: Tray): { label: string; value: string }[] {
  const kinds = Object.keys(RECIPE) as ItemKind[];
  return [
    ...kinds.map((kind) => {
      const counts = new Map<string, number>();
      for (const id of t.ids) {
        const item = ITEM_BY_ID.get(id);
        if (item?.kind === kind) counts.set(item.name, (counts.get(item.name) ?? 0) + 1);
      }
      return {
        label: RECIPE[kind].label,
        value: [...counts].map(([name, n]) => (n > 1 ? `${n} ${name}` : name)).join(', ') || 'Still to pick',
      };
    }),
    { label: 'Pot', value: `${WRAPS.find((w) => w.id === t.wrap)!.name}, ${RIBBONS.find((r) => r.id === t.ribbon)!.name.toLowerCase()}` },
    {
      label: 'Extras',
      value: [t.lights && 'Battery lights', t.garland && 'Silver garland', t.gems && 'Gem stickers'].filter(Boolean).join(', ') || 'None',
    },
  ];
}

export const trayOf = (t: TreeState): Tray =>
  ({ ids: t.items.map((p) => p.id), wrap: t.wrap, ribbon: t.ribbon, lights: t.lights, garland: t.garland, gems: t.gems });

// ─── Booking a table ───────────────────────────────────────────────────────

export const DRAFT_KEY = 'slowdrip-christmas-tree';

/** Open 7:00 to 20:00. A tree takes about 45 minutes, so the last table is at 19:00. */
export const BOOKING_TIMES = Array.from({ length: 25 }, (_, i) =>
  `${String(7 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
export const MAX_GUESTS = 20;
export const BOOKING_DAYS_AHEAD = 60;

/** 14:30 as 2:30 PM */
export const clock = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** Date and time in Phnom Penh (UTC+7, no daylight saving), as YYYY-MM-DD and HH:MM. */
export function shopTime(offsetDays = 0) {
  const iso = new Date(Date.now() + (7 + offsetDays * 24) * 3_600_000).toISOString();
  return { day: iso.slice(0, 10), time: iso.slice(11, 16) };
}

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** First default slot nobody is sitting in, or the roomiest spot on the front of the tree. */
export function freeSpot(items: Placed[], kind: ItemKind): [number, number] {
  const gap = (u: number, a: number) =>
    Math.min(9, ...items.map((p) => Math.hypot((p.u - u) * 3.4, wrapAngle(p.a - a) * (1.05 - u) * 0.95)));
  const slot = SLOTS[kind].find(([u, a]) => gap(u, a) > 0.3);
  if (slot) return slot;
  let best: [number, number] = SLOTS[kind][0];
  let bestGap = -1;
  for (let u = 0.08; u < 0.8; u += 0.08) {
    for (let a = -1.1; a <= 1.1; a += 0.2) {
      const g = gap(u, a);
      if (g > bestGap) { bestGap = g; best = [u, a]; }
    }
  }
  return best;
}

// ─── Share links ───────────────────────────────────────────────────────────
// The whole tree travels in the link after the #, which browsers never send to
// a server. No account, no database, and the wish stays between two people.

const toBase64Url = (s: string) => {
  let bin = '';
  new TextEncoder().encode(s).forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromBase64Url = (s: string) =>
  new TextDecoder().decode(
    Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
  );

export function encodeTree(t: TreeState): string {
  return toBase64Url(JSON.stringify([
    1,
    t.items.map((p) => [ITEMS.findIndex((i) => i.id === p.id), Math.round(p.u * 100), Math.round(p.a * 100)]),
    WRAPS.findIndex((w) => w.id === t.wrap),
    RIBBONS.findIndex((r) => r.id === t.ribbon),
    BACKDROPS.findIndex((b) => b.id === t.backdrop),
    (t.lights ? 1 : 0) | (t.garland ? 2 : 0) | (t.gems ? 4 : 0),
    t.to, t.from, t.wish,
  ]));
}

/** Returns null for anything malformed: links get truncated by chat apps, and anyone can edit one. */
export function decodeTree(code: string): TreeState | null {
  try {
    const d = JSON.parse(fromBase64Url(code));
    if (!Array.isArray(d) || d[0] !== 1 || !Array.isArray(d[1])) return null;
    const used: Record<ItemKind, number> = { big: 0, small: 0, charm: 0, friend: 0 };
    const items: Placed[] = [];
    for (const entry of d[1]) {
      if (!Array.isArray(entry)) continue;
      const item = ITEMS[entry[0]];
      const u = Number(entry[1]) / 100;
      const a = Number(entry[2]) / 100;
      if (!item || !Number.isFinite(u) || !Number.isFinite(a)) continue;
      if (++used[item.kind] > RECIPE[item.kind].max) continue;
      items.push({ uid: newUid(), id: item.id, u: Math.min(0.95, Math.max(0.02, u)), a: wrapAngle(a) });
    }
    const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
    const flags = Number(d[5]) || 0;
    return {
      items,
      wrap: (WRAPS[d[2]] ?? WRAPS[0]).id,
      ribbon: (RIBBONS[d[3]] ?? RIBBONS[0]).id,
      backdrop: (BACKDROPS[d[4]] ?? BACKDROPS[0]).id,
      lights: !!(flags & 1),
      garland: !!(flags & 2),
      gems: !!(flags & 4),
      to: text(d[6], LIMITS.name),
      from: text(d[7], LIMITS.name),
      wish: text(d[8], LIMITS.wish),
    };
  } catch {
    return null;
  }
}

const SEEN = 'slowdrip-christmas-opened';
/** Trees already unwrapped on this phone, so they do not arrive wrapped twice. */
export function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}
export function markSeen(id: string) {
  try { localStorage.setItem(SEEN, JSON.stringify([...new Set([...readSeen(), id])].slice(-60))); } catch { /* storage blocked */ }
}
