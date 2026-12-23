import { ITEMS } from './christmas-data';

/**
 * Gifts friends leave under a tree.
 *
 * Whoever makes a tree gets a random key for it. The link that opens the tree
 * carries the key; the link friends get carries only the tree's id, which is a
 * one-way hash of the key. So friends can add a gift but never read the others.
 */

export type Gift = { id: string; box: string; sender?: string; message?: string; surprise?: string };

export const GIFT_LIMITS = { sender: 24, message: 240, perTree: 20 };

// Saved with each gift, so an id can be added here but never removed
export const BOXES = [
  { id: 'drops', name: 'Slow drops' },
  { id: 'burgundy', name: 'Burgundy' },
  { id: 'pine', name: 'Snowy pine' },
  { id: 'kraft', name: 'Brown paper' },
] as const;
export type BoxId = (typeof BOXES)[number]['id'];

export const SURPRISES = ITEMS.filter((i) => i.kind === 'friend');

export const isTreeId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v);
export const isTreeKey = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{16,64}$/.test(v);

export async function treeIdOf(key: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return Array.from(new Uint8Array(hash).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
}

const KEYS = 'slowdrip-christmas-keys';
const memory: Record<string, string> = {};

/** One key per person a tree is for, so gifts for Dara never turn up under Sokha's tree. */
export function keyFor(name: string) {
  const who = `to:${name.trim().toLowerCase()}`;
  let saved = memory;
  try { saved = { ...memory, ...JSON.parse(localStorage.getItem(KEYS) ?? '{}') }; } catch { /* storage blocked: lasts until the page closes */ }
  if (isTreeKey(saved[who])) return saved[who];
  const key = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  memory[who] = key;
  try { localStorage.setItem(KEYS, JSON.stringify({ ...saved, [who]: key })); } catch { /* as above */ }
  return key;
}

const SEEN = 'slowdrip-christmas-opened';
/** What has been unwrapped on this phone: trees by key, gifts by id. */
export function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}
export function markSeen(id: string) {
  try { localStorage.setItem(SEEN, JSON.stringify([...new Set([...readSeen(), id])].slice(-400))); } catch { /* storage blocked */ }
}

// ─── Talking to the server ─────────────────────────────────────────────────

const OFFLINE = 'You seem to be offline. Check your connection and try again.';

async function call(path: string, init: RequestInit) {
  let res: Response;
  try { res = await fetch(`/api/christmas-gifts${path}`, init); } catch { throw new Error(OFFLINE); }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? 'The gifts could not be reached. Try again in a minute.');
  return json;
}

export const loadGifts = async (tree: string, key?: string): Promise<Gift[]> =>
  (await call(`?tree=${tree}`, { headers: key ? { 'X-Tree-Key': key } : {} })).gifts;

export const sendGift = (tree: string, gift: Required<Gift>) =>
  call(`?tree=${tree}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(gift) });

export const removeGift = (tree: string, key: string, id: string) =>
  call(`?tree=${tree}&id=${id}`, { method: 'DELETE', headers: { 'X-Tree-Key': key } });
