import { NextRequest, NextResponse } from 'next/server';
import { BOXES, GIFT_LIMITS, SURPRISES, isTreeId, isTreeKey } from '@/lib/christmas-gifts';

const POS_API_URL = process.env.POS_API_URL ?? 'http://localhost:8000/api';

// The backend sleeps when nobody has used it for a while and can take most of a
// minute to wake up, so wait for it rather than lose someone's note.
export const maxDuration = 60;
const TIMEOUT_MS = 55_000;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

async function backend(tree: string, path: string, init: RequestInit = {}) {
  try {
    const res = await fetch(`${POS_API_URL}/public/christmas-trees/${tree}/gifts${path}`, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...init.headers },
    });
    if (res.ok) return { json: await res.json() };
    if (res.status === 409) return { error: fail(`This tree already has ${GIFT_LIMITS.perTree} gifts under it.`, 409) };
    if (res.status === 429) return { error: fail('Many people are wrapping gifts right now. Try again in a minute.', 429) };
    console.error('Christmas gifts: backend answered', res.status);
  } catch (err) {
    console.error('Christmas gifts: backend unreachable:', (err as Error).name);
  }
  return { error: fail('The gifts could not be reached. Try again in a minute.', 502) };
}

const treeOf = (req: NextRequest) => {
  const tree = req.nextUrl.searchParams.get('tree');
  return isTreeId(tree) ? tree : null;
};
const keyOf = (req: NextRequest) => {
  const key = req.headers.get('x-tree-key');
  return isTreeKey(key) ? key : null;
};

/** Everyone with the link sees the boxes. Notes only come back for the tree's key. */
export async function GET(req: NextRequest) {
  const tree = treeOf(req);
  if (!tree) return fail('That tree link is incomplete. Ask for it again.', 400);
  const key = keyOf(req);
  const { json, error } = await backend(tree, '', { headers: key ? { 'X-Tree-Key': key } : {} });
  return error ?? NextResponse.json({ gifts: json.data }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const tree = treeOf(req);
  if (!tree) return fail('That tree link is incomplete. Ask for it again.', 400);
  const body = await req.json().catch(() => null);
  const text = (v: unknown) => (typeof v === 'string' ? v.replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim() : '');
  const sender = text(body?.sender).replace(/\n/g, ' ');
  const message = text(body?.message);
  if (typeof body?.id !== 'string' || !UUID.test(body.id)) return fail('That gift could not be read. Try again.', 400);
  if (!sender) return fail('Add your name.', 400);
  if (!message) return fail('Write a note first.', 400);
  if (sender.length > GIFT_LIMITS.sender || message.length > GIFT_LIMITS.message) return fail('That note is too long. Make it shorter.', 400);
  if (!BOXES.some((b) => b.id === body.box) || !SURPRISES.some((s) => s.id === body.surprise)) return fail('Choose a box and a surprise.', 400);

  const { error } = await backend(tree, '', {
    method: 'POST',
    body: JSON.stringify({ id: body.id, sender, message, box: body.box, surprise: body.surprise }),
  });
  return error ?? NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const tree = treeOf(req);
  const key = keyOf(req);
  const id = req.nextUrl.searchParams.get('id');
  if (!tree || !key || !id || !UUID.test(id)) return fail('Only the person this tree is for can remove a gift.', 403);
  const { error } = await backend(tree, `/${id}`, { method: 'DELETE', headers: { 'X-Tree-Key': key } });
  return error ?? NextResponse.json({ ok: true });
}
