'use client';

import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { bricolage } from '@/lib/fonts';
import {
  BOOKING_DAYS_AHEAD, BOOKING_TIMES, DRAFT_KEY, MAX_GUESTS, clock, decodeTree, dropSoldOut, shopTime, trayOf, trayRows, type Tray,
} from '@/lib/christmas-data';

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a1230]';
const INPUT = `mt-1.5 block h-12 w-full min-w-0 rounded-lg border border-[#54102a]/25 bg-white px-3 text-base font-normal text-[#2b2024] ${FOCUS}`;
const LABEL = 'block min-w-0 text-sm font-semibold text-[#54102a]';
const PRIMARY = `rounded-full bg-[#8a1230] px-6 py-3.5 text-center text-sm font-semibold text-white transition-colors hover:bg-[#6d0d25] disabled:opacity-60 ${FOCUS}`;
const TELEGRAM = 'https://t.me/+85598653599';

const MAPS = 'https://maps.app.goo.gl/UVNvhRhpQ3GGYuws8';

const dayName = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const timesOn = (day: string) => {
  const now = shopTime();
  return day === now.day ? BOOKING_TIMES.filter((t) => t > now.time) : BOOKING_TIMES;
};

function GoodToKnow() {
  return (
    <dl className="mt-5 space-y-3 rounded-2xl bg-[#1d3d2d] p-5 text-sm leading-relaxed text-white">
      <div>
        <dt className="font-semibold">No deadline, no rush</dt>
        <dd className="text-[#d5e6da]">Not finished? Leave your tree with us. We will keep it for you, and you can come back any day to finish it.</dd>
      </div>
      <div>
        <dt className="font-semibold">Where to find us</dt>
        <dd className="text-[#d5e6da]">
          Slow Drip, #188, St. Keo Chenda, Sangkat Chroy Chongva, Phnom Penh.{' '}
          <a href={MAPS} target="_blank" rel="noopener noreferrer" className="font-semibold text-white underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Get directions</a>
        </dd>
      </div>
      <div>
        <dt className="font-semibold">Open every day, 7:00 AM to 8:00 PM</dt>
        <dd className="text-[#d5e6da]">No booking? Just walk in. We are happy to see you.</dd>
      </div>
    </dl>
  );
}

/** Opens from any link to #book, so "slowdrip…/christmas#book" also works in a post or a chat. */
export function BookingDialog() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', telegram: '', day: '', time: '', guests: '2' });
  const [tray, setTray] = useState<Tray | null>(null);
  const [withTray, setWithTray] = useState(true);
  const [state, setState] = useState<'form' | 'sending' | 'sent'>('form');
  const [error, setError] = useState('');
  const sentTitle = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const check = (e?: HashChangeEvent) => {
      if (window.location.hash !== '#book') return;
      // Put back whatever was after the # (a gift tree, for example)
      const before = e?.oldURL ? new URL(e.oldURL).hash : '';
      history.replaceState(null, '', window.location.pathname + (before === '#book' ? '' : before));
      let mine: Tray | null = null;
      try {
        const draft = decodeTree(localStorage.getItem(DRAFT_KEY) ?? '');
        if (draft) mine = trayOf(dropSoldOut(draft));
      } catch { /* storage blocked: book without a list */ }
      setTray(mine?.ids.length ? mine : null);
      setState('form');
      setError('');
      setForm((f) => {
        const day = f.day && timesOn(f.day).length && f.day >= shopTime().day ? f.day : timesOn(shopTime().day).length ? shopTime().day : shopTime(1).day;
        const times = timesOn(day);
        return { ...f, day, time: times.includes(f.time) ? f.time : '' };
      });
      setOpen(true);
    };
    // Phones are still settling the page width at first; opening then squashes the page behind the form
    let timer: ReturnType<typeof setTimeout>;
    const first = () => { timer = setTimeout(check, 250); };
    if (document.readyState === 'complete') first();
    else window.addEventListener('load', first, { once: true });
    window.addEventListener('hashchange', check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('load', first);
      window.removeEventListener('hashchange', check);
    };
  }, []);

  useEffect(() => { if (state === 'sent') sentTitle.current?.focus(); }, [state]);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const times = timesOn(form.day);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === 'sending') return;
    setState('sending');
    setError('');
    try {
      const res = await fetch('/api/christmas-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, guests: Number(form.guests), tray: withTray ? tray : null }),
      });
      if (res.ok) { setState('sent'); return; }
      const json = await res.json().catch(() => null);
      setError(json?.error ?? 'Your booking did not reach us. Message us on Telegram instead, or just walk in.');
    } catch {
      setError('You seem to be offline. Check your connection and send it again.');
    }
    setState('form');
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[92svh] gap-0 overflow-y-auto rounded-3xl border-0 bg-white p-6 text-[#2b2024] sm:max-w-lg sm:p-9">
        {state === 'sent' ? (
          <>
            <DialogTitle ref={sentTitle} tabIndex={-1} className={`${bricolage.className} break-words pr-8 text-3xl font-bold leading-tight tracking-tight text-[#54102a] outline-none`}>
              Thank you, {form.name.trim()}!
            </DialogTitle>
            <DialogDescription className="mt-3 text-base leading-relaxed text-[#2b2024]">
              We have your booking request for {dayName(form.day)} at {clock(form.time)}. Our team will contact you on {form.phone} to confirm your table.
            </DialogDescription>
            <GoodToKnow />
            <div className="mt-7 flex flex-col gap-2.5">
              <button type="button" onClick={() => setOpen(false)} className={PRIMARY}>Back to my tree</button>
              <a href={TELEGRAM} target="_blank" rel="noopener noreferrer" className={`rounded-full px-6 py-3 text-center text-sm font-semibold text-[#54102a] underline underline-offset-4 ${FOCUS}`}>
                Message us on Telegram
              </a>
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            <DialogTitle className={`${bricolage.className} pr-8 text-3xl font-bold leading-tight tracking-tight text-[#54102a]`}>
              Book a tree table
            </DialogTitle>
            <DialogDescription className="mt-2 text-sm leading-relaxed text-[#5d4a4f]">
              Come and decorate a real tree with us in Chroy Chongva. Tell us when you would like to come, and our team will contact you to confirm.
            </DialogDescription>
            <GoodToKnow />
            <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-4">
              <label className={`${LABEL} col-span-2`}>
                Name
                <input required maxLength={60} autoComplete="name" value={form.name} onChange={set('name')} className={INPUT} />
              </label>
              <label className={`${LABEL} col-span-2 sm:col-span-1`}>
                Phone
                <input required type="tel" maxLength={24} autoComplete="tel" value={form.phone} onChange={set('phone')} className={INPUT} />
              </label>
              <label className={`${LABEL} col-span-2 sm:col-span-1`}>
                Telegram username <span className="font-normal text-[#6b565d]">(optional)</span>
                <input maxLength={40} autoComplete="off" autoCapitalize="none" value={form.telegram} onChange={set('telegram')} className={INPUT} />
              </label>
              <label className={`${LABEL} col-span-2 sm:col-span-1`}>
                Day
                <input
                  required
                  type="date"
                  min={shopTime().day}
                  max={shopTime(BOOKING_DAYS_AHEAD).day}
                  value={form.day}
                  onChange={(e) => {
                    const day = e.target.value;
                    setForm((f) => ({ ...f, day, time: timesOn(day).includes(f.time) ? f.time : '' }));
                  }}
                  className={`${INPUT} appearance-none`}
                />
              </label>
              <div className="col-span-2 grid grid-cols-2 gap-3 sm:col-span-1">
                <label className={LABEL}>
                  Time
                  <select required value={form.time} onChange={set('time')} className={INPUT}>
                    <option value="" disabled>{times.length ? 'Choose' : 'Closed'}</option>
                    {times.map((t) => <option key={t} value={t}>{clock(t)}</option>)}
                  </select>
                </label>
                <label className={LABEL}>
                  People
                  <input required type="number" inputMode="numeric" min={1} max={MAX_GUESTS} value={form.guests} onChange={set('guests')} className={INPUT} />
                </label>
              </div>
            </div>

            {tray && (
              <div className="mt-5 rounded-2xl bg-[#f7eef0] p-4 text-sm leading-relaxed">
                <label className="flex cursor-pointer items-start gap-3 font-semibold text-[#54102a]">
                  <input type="checkbox" checked={withTray} onChange={(e) => setWithTray(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#8a1230]" />
                  Send my piece list, so the team can check what is still in stock
                </label>
                {withTray && (
                  <div className="mt-2 pl-8 text-[#5d4a4f]">
                    {trayRows(tray).filter((r) => r.value !== 'Still to pick' && r.value !== 'None').map((r) => (
                      <p key={r.label}>{r.label}: {r.value}</p>
                    ))}
                    <p className="mt-1">Your wish is not included.</p>
                  </div>
                )}
              </div>
            )}

            {error && (
              <p role="alert" className="mt-4 text-sm font-medium leading-relaxed text-[#8a1230]">
                {error}{' '}
                <a href={TELEGRAM} target="_blank" rel="noopener noreferrer" className={`underline underline-offset-4 ${FOCUS}`}>Open Telegram</a>
              </p>
            )}
            <button type="submit" disabled={state === 'sending'} className={`${PRIMARY} mt-6 w-full`}>
              {state === 'sending' ? 'Sending' : 'Send booking'}
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
