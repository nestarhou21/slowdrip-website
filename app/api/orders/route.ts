import { NextRequest, NextResponse, after } from 'next/server';
import { notifyNewOrder } from '@/lib/telegram';
import { chairsIn, cleanName, cleanTable, cleanZone } from '@/lib/table';
import { isSugar } from '@/lib/sugar';
import { SET_DRINKS, isSmoresSet } from '@/lib/christmas-menu';
import { MAX_QUANTITY, type Order, type OrderItem } from '@/types/order';

const POS_API_URL = process.env.POS_API_URL ?? 'http://localhost:8000/api';

// A cold Render instance can take ~30s to wake; beyond that the customer is
// better served by an error they can retry than by a spinner.
const POS_TIMEOUT_MS = 30_000;

export const maxDuration = 45;

export async function GET(req: NextRequest) {
  // Order status lookup by order number, e.g. /api/orders?number=WEB-ABC123
  const number = req.nextUrl.searchParams.get('number');
  if (!number) {
    return NextResponse.json({ orders: [] });
  }
  try {
    const res = await fetch(`${POS_API_URL}/public/orders/${encodeURIComponent(number)}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(POS_TIMEOUT_MS),
    });
    if (!res.ok) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    const json = await res.json();
    return NextResponse.json({ order: json.data });
  } catch {
    return NextResponse.json({ error: 'Order service unavailable' }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const table = cleanTable(body.table);
    // Missing only from a page that was already open before there were zones
    const zone = cleanZone(body.zone);
    if (!table) return NextResponse.json({ error: 'Add your table number.' }, { status: 400 });

    const name = cleanName(body.name);
    const items: OrderItem[] = Array.isArray(body.items) ? body.items : [];
    if (!items.length || !items.every((i) => i?.name && Number(i.price) >= 0 && Number(i.quantity) >= 1 && (i.sugar == null || isSugar(i.sugar)))) {
      return NextResponse.json({ error: 'Your order is empty. Add something from the menu.' }, { status: 400 });
    }
    if (!items.every((i) => Number.isInteger(Number(i.quantity)) && Number(i.quantity) <= MAX_QUANTITY)) {
      return NextResponse.json({ error: `You can order up to ${MAX_QUANTITY} of one item here. For more, please ask our staff.` }, { status: 400 });
    }
    // Drinks in a set are free, so only a set can have them, and only as many as come with it.
    // A page that was already open before sets had drinks sends none, and staff ask.
    if (!items.every((i) => i.drinks == null || (isSmoresSet(i.name) && Array.isArray(i.drinks) && i.drinks.length === SET_DRINKS && i.drinks.every((d) => typeof d?.name === 'string' && d.name && d.name.length <= 100 && isSugar(d.sugar))))) {
      return NextResponse.json({ error: `Choose the ${SET_DRINKS} drinks for your s'mores set.` }, { status: 400 });
    }
    const total = items.reduce((sum, i) => sum + Number(i.price) * Number(i.quantity), 0);
    const paid = body.paid === true;

    // Forward to the Slow Drip POS backend so the order shows up in the admin
    // portal. It stays unpaid there: a customer's word does not settle the till.
    const posNotes = `${zone ? `ZONE ${zone} (${chairsIn(zone).toUpperCase()}), ` : ''}TABLE ${table} | ${paid ? 'CUSTOMER SAYS PAID, PLEASE CHECK' : 'NOT PAID YET'}`;

    let posOrder: { id: string; order_number: string } | null = null;
    try {
      const posRes = await fetch(`${POS_API_URL}/public/orders`, {
        method: 'POST',
        signal: AbortSignal.timeout(POS_TIMEOUT_MS),
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          zone,
          table,
          customer_name: name ?? null,
          order_type: 'dine_in',
          notes: posNotes,
          items: items.flatMap((i) => [{
            name: i.name,
            size: i.size ?? null,
            quantity: i.quantity,
            unit_price: i.price,
            // Written the way the till does, which is what its cup labels read.
            // A label shows "Hot" in place of a size, so a hot drink with a size says it in a note.
            customisation: [i.hot && (i.size ? 'HOT' : 'Ice: Hot Drink'), i.sugar && `Sugar: ${i.sugar}`, !Number(i.price) && 'ADD PRICE AT COUNTER', isSmoresSet(i.name) && !i.drinks && `ASK WHICH ${SET_DRINKS} DRINKS`].filter(Boolean).join(' | ') || null,
          },
          // Their own lines, so each cup gets its own label
          ...(i.drinks ?? []).map((d) => ({
            name: d.name,
            size: 'L',
            quantity: i.quantity,
            unit_price: 0,
            customisation: `Sugar: ${d.sugar} | In s'mores set`,
          }))]),
        }),
      });

      if (!posRes.ok) {
        const errBody = await posRes.text().catch(() => '');
        console.error('POS order creation failed:', posRes.status, errBody);
        return NextResponse.json(
          { error: 'Could not reach the store. Please try again in a moment.' },
          { status: 502 }
        );
      }

      const posJson = await posRes.json();
      posOrder = posJson.data;
    } catch (err) {
      console.error('POS backend unreachable:', err);
      return NextResponse.json(
        { error: 'Could not reach the store. Please try again in a moment.' },
        { status: 502 }
      );
    }

    const order: Order = {
      id: posOrder?.order_number ?? `SD${Date.now().toString(36).toUpperCase()}`,
      items,
      status: 'pending',
      total,
      createdAt: new Date(),
      zone: zone ?? undefined,
      table,
      name,
      paid,
    };

    // Send the Telegram notification AFTER the response is returned, so it
    // never delays the customer's confirmation — but via after() so Vercel
    // keeps the function alive until it actually finishes (a plain
    // fire-and-forget promise is killed the instant the response is sent,
    // which is why notifications weren't arriving).
    after(async () => {
      try {
        await notifyNewOrder(order);
      } catch (err) {
        console.error('Telegram notification failed:', err);
      }
    });

    return NextResponse.json({ success: true, orderId: order.id }, { status: 201 });
  } catch (err) {
    console.error('Order creation error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
