import type { Order } from '@/types/order';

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

  const lines = order.items.map(
    (i) => `  • ${esc(i.name)}${i.size ? ` (${i.size})` : ''} ×${i.quantity} — $${(i.price * i.quantity).toFixed(2)}`
  );

  const message = [
    `🛎 <b>New Order #${order.id}</b>`,
    '',
    order.table ? `🪑 <b>TABLE ${esc(order.table)}</b>` : '',
    `<b>Customer:</b> ${esc(order.customerName || 'No name given')}`,
    order.phone ? `<b>Phone:</b> ${esc(order.phone)}` : '',
    `<b>Type:</b> ${order.pickupType === 'dine-in' ? 'Dine-in' : order.pickupType === 'delivery' ? '🛵 DELIVERY' : 'Takeaway'}`,
    order.address ? `<b>Deliver to:</b> ${esc(order.address)}` : '',
    order.telegram ? `<b>Telegram:</b> ${esc(order.telegram)}` : '',
    order.sweetness ? `<b>Sweetness:</b> ${esc(order.sweetness)}` : '',
    '',
    '<b>Items:</b>',
    ...lines,
    '',
    `<b>Total: $${order.total.toFixed(2)}</b>`,
    order.notes ? `\n<b>Notes:</b> ${esc(order.notes)}` : '',
  ]
    .filter((l) => l !== undefined && l !== null)
    .join('\n');

  return sendMessage(chatId, message);
}
