import type { Order } from '@/types/order';
import { itemOptions, setDrinkLines } from '@/lib/sugar';
import { chairsIn } from '@/lib/table';

export async function sendMessage(chatId: string, text: string, token = process.env.TELEGRAM_BOT_TOKEN) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    // Staff notification is best-effort: never let it delay or fail an order.
    signal: AbortSignal.timeout(6000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
  });
  return res.json();
}

/** Messages are sent as HTML, so a customer typing < or & would otherwise stop the whole message. */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function notifyNewOrder(order: Order) {
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!chatId) return;

  const lines = order.items.flatMap(
    (i) => [`  • ${esc(i.name)}${itemOptions(i) ? ` (${itemOptions(i)})` : ''} ×${i.quantity} — ${i.price ? `$${(i.price * i.quantity).toFixed(2)}` : 'ADD PRICE AT COUNTER'}`,
      ...setDrinkLines(i).map((d) => `      ${esc(d)}, in the set`)]
  );

  const message = [
    `🛎 <b>New Order #${order.id}</b>`,
    '',
    `🪑 <b>${order.zone ? `ZONE ${order.zone} (${chairsIn(order.zone)}), ` : ''}TABLE ${esc(order.table)}</b>`,
    ...(order.name ? [`👤 <b>${esc(order.name)}</b>`] : []),
    order.paid ? '✅ <b>Customer says PAID</b> (please check)' : '💵 <b>NOT PAID YET</b>',
    '',
    '<b>Items:</b>',
    ...lines,
    '',
    `<b>Total: $${order.total.toFixed(2)}</b>${order.items.some((i) => !i.price) ? ' + items with no price' : ''}`,
  ]
    .join('\n');

  return sendMessage(chatId, message);
}
