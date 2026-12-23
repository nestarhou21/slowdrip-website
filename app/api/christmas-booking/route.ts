import { NextRequest, NextResponse } from 'next/server';
import {
  BOOKING_DAYS_AHEAD, BOOKING_TIMES, ITEM_BY_ID, MAX_GUESTS, RIBBONS, WRAPS, clock, shopTime, trayRows,
} from '@/lib/christmas-data';
import { sendMessage } from '@/lib/telegram';

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
// The message is sent as Telegram HTML
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

/**
 * Sends to the Christmas bot if it has its own settings, then to the bot that
 * announces orders if that fails. Unlike orders, this message is the only record
 * of the booking, so it only counts as sent once Telegram accepts it.
 */
async function deliver(message: string) {
  const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, CHRISTMAS_TELEGRAM_BOT_TOKEN, CHRISTMAS_TELEGRAM_CHAT_ID } = process.env;
  const bots = [
    { name: 'Christmas bot', token: CHRISTMAS_TELEGRAM_BOT_TOKEN, chat: CHRISTMAS_TELEGRAM_CHAT_ID || TELEGRAM_CHAT_ID },
    { name: 'orders bot', token: TELEGRAM_BOT_TOKEN, chat: TELEGRAM_CHAT_ID },
  ];
  for (const { name, token, chat } of bots) {
    if (!token || !chat) continue;
    try {
      const sent = await sendMessage(chat, message, token);
      if (sent?.ok) return true;
      console.error(`Christmas booking refused by the ${name}:`, sent?.description);
    } catch (err) {
      console.error(`Christmas booking could not reach the ${name}:`, (err as Error).name);
    }
  }
  return false;
}

/** Christmas table requests. They go straight to the team's Telegram chat. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return bad('That booking could not be read. Try again.');

  const name = text(body.name, 60);
  const phone = text(body.phone, 24);
  const telegram = text(body.telegram, 40);
  const day = text(body.day, 10);
  const time = text(body.time, 5);
  const guests = Number(body.guests);

  if (!name) return bad('Add your name.');
  if (!/^[+\d\s().-]+$/.test(phone) || !/^\d{8,15}$/.test(phone.replace(/\D/g, ''))) return bad('Check your phone number.');
  const now = shopTime();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00Z`) : null;
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) return bad('Choose a day.');
  if (!BOOKING_TIMES.includes(time)) return bad('Choose a time between 7:00 AM and 7:00 PM.');
  if (day < now.day || (day === now.day && time <= now.time)) return bad('That time has passed. Choose a later one.');
  if (day > shopTime(BOOKING_DAYS_AHEAD).day) return bad('That day is too far ahead. Choose a closer one.');
  if (!Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) return bad('Check how many people are coming.');

  const lines = [
    '🎄 <b>Christmas tree table request</b>',
    '',
    `<b>Name:</b> ${esc(name)}`,
    `<b>Phone:</b> ${esc(phone)}`,
    telegram ? `<b>Telegram:</b> ${esc(telegram)}` : '',
    `<b>Day:</b> ${date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}`,
    `<b>Time:</b> ${clock(time)}`,
    `<b>People:</b> ${guests}`,
  ].filter((l, i) => l || i === 1);

  // Only known piece ids are accepted, so nothing a visitor types can appear as a piece
  const tray = body.tray;
  if (tray && Array.isArray(tray.ids)) {
    const ids = (tray.ids as unknown[]).slice(0, 20).filter((id): id is string => typeof id === 'string' && ITEM_BY_ID.has(id));
    const rows = trayRows({
      ids,
      wrap: (WRAPS.find((w) => w.id === tray.wrap) ?? WRAPS[0]).id,
      ribbon: (RIBBONS.find((r) => r.id === tray.ribbon) ?? RIBBONS[0]).id,
      lights: tray.lights === true,
      garland: tray.garland === true,
      gems: tray.gems === true,
    });
    const check = [...new Set(ids)].map((id) => ITEM_BY_ID.get(id)!).filter((i) => i.few).map((i) => i.name);
    if (tray.lights === true) check.push('Battery lights');
    lines.push('', '<b>Their tree</b>', ...rows.map((r) => `${r.label}: ${r.value}`));
    if (check.length) lines.push('', `⚠️ <b>Check we still have:</b> ${check.join(', ')}`);
  }
  lines.push('', '👉 Please contact them to confirm.', 'We told them there is no deadline: if they do not finish, we keep their tree so they can come back.');

  if (await deliver(lines.join('\n'))) return NextResponse.json({ ok: true }, { status: 201 });
  return NextResponse.json({ error: 'Your booking did not reach us. Message us on Telegram instead, or just walk in.' }, { status: 502 });
}
