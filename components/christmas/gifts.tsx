'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { bricolage } from '@/lib/fonts';
import { BOXES, GIFT_LIMITS, SURPRISES, removeGift, sendGift, type Gift } from '@/lib/christmas-gifts';

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a1230]';
const PRIMARY = `rounded-full bg-[#8a1230] px-6 py-3.5 text-center text-sm font-semibold text-white transition-colors hover:bg-[#6d0d25] disabled:opacity-60 ${FOCUS}`;
const INPUT = `mt-1.5 block w-full rounded-lg border border-[#54102a]/25 bg-white px-3 py-2.5 text-base font-normal text-[#2b2024] ${FOCUS}`;
const LABEL = 'block text-sm font-semibold text-[#54102a]';
/** One of the toys the cafe has in stock */
const anySurprise = () => {
  const inStock = SURPRISES.filter((s) => !s.out);
  const from = inStock.length ? inStock : SURPRISES;
  return from[Math.floor(Math.random() * from.length)].id;
};
const thumb = (id: string) => `/asset/christmas/items/${id}.webp`;

/** A friend writes a note and picks a box. What jumps out of it is a surprise to them too. */
export function AddGift({ open, onOpenChange, tree, to, onAdded }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  tree: string;
  to: string;
  onAdded: (g: Gift) => void;
}) {
  const [sender, setSender] = useState('');
  const [message, setMessage] = useState('');
  const [box, setBox] = useState<string>(BOXES[0].id);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  // Kept until it is accepted, so trying again never leaves the same gift twice
  const id = useRef('');
  const surprise = useRef('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (!sender.trim() || !message.trim()) { setError(sender.trim() ? 'Write a note first.' : 'Add your name.'); return; }
    setSending(true);
    setError('');
    id.current ||= crypto.randomUUID();
    surprise.current ||= anySurprise();
    try {
      await sendGift(tree, { id: id.current, sender: sender.trim(), message: message.trim(), box, surprise: surprise.current });
      const gift = { id: id.current, box };
      id.current = '';
      surprise.current = '';
      setMessage('');
      onAdded(gift);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!sending) onOpenChange(v); }}>
      <DialogContent className="max-h-[92svh] gap-0 overflow-y-auto rounded-3xl border-0 bg-white p-6 text-[#2b2024] sm:max-w-lg sm:p-9">
        <form onSubmit={submit}>
          <DialogTitle className={`${bricolage.className} break-words pr-8 text-3xl font-bold leading-tight tracking-tight text-[#54102a]`}>
            Wrap a gift{to ? ` for ${to}` : ''}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-relaxed text-[#5d4a4f]">
            Your note goes inside the box. Slow Drip stores it, and only {to || 'the person this tree is for'} and whoever made the tree can open it.
          </DialogDescription>
          <div className="mt-5 space-y-5">
            <label className={LABEL}>
              Your name
              <input required maxLength={GIFT_LIMITS.sender} autoComplete="off" value={sender} onChange={(e) => setSender(e.target.value)} className={INPUT} />
            </label>
            <label className={LABEL}>
              <span className="flex justify-between">
                Your note
                <span className="font-normal tabular-nums text-[#6b565d]">{message.length}/{GIFT_LIMITS.message}</span>
              </span>
              <textarea required rows={3} maxLength={GIFT_LIMITS.message} value={message} onChange={(e) => setMessage(e.target.value)} className={`${INPUT} resize-none`} />
            </label>
            <Pick legend="The box" name="gift-box" options={BOXES} value={box} onChange={setBox} image={(b) => thumb(`box-${b}`)} />
          </div>
          {error && <p role="alert" className="mt-4 text-sm font-medium leading-relaxed text-[#8a1230]">{error}</p>}
          <button type="submit" disabled={sending} className={`${PRIMARY} mt-6 w-full`}>
            {sending ? 'Wrapping your gift' : 'Put it under the tree'}
          </button>
          {sending && <p role="status" className="mt-2 text-center text-sm text-[#5d4a4f]">This can take up to a minute. Keep this page open.</p>}
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Pick({ legend, name, options, value, onChange, image }: {
  legend: string;
  name: string;
  options: readonly { id: string; name: string }[];
  value: string;
  onChange: (v: string) => void;
  image: (id: string) => string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-[#54102a]">{legend}</legend>
      <div className="grid grid-cols-4 gap-2">
        {options.map((o) => (
          <label key={o.id} className="cursor-pointer">
            <input type="radio" name={name} className="peer sr-only" checked={value === o.id} onChange={() => onChange(o.id)} />
            <span className="flex h-full flex-col items-center rounded-2xl bg-[#f7eef0] px-1 pb-2 pt-1.5 ring-[#8a1230] transition-colors hover:bg-[#f6dbe2] peer-checked:ring-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-[#8a1230]">
              <Image src={image(o.id)} alt="" width={256} height={256} sizes="90px" className="aspect-square w-[82%] object-contain" />
              <span className="mt-1 text-center text-xs font-medium leading-tight">{o.name}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The note from an opened box. No dark overlay: the surprise is still dancing behind it. */
export function GiftNote({ gift, tree, treeKey, next, onClose, onRemoved }: {
  gift: Gift;
  tree: string;
  treeKey: string;
  next: { left: number; open: () => void } | null;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');
  const title = useRef<HTMLHeadingElement>(null);

  const remove = async () => {
    setRemoving(true);
    setError('');
    try {
      await removeGift(tree, treeKey, gift.id);
      onRemoved();
    } catch (err) {
      setError((err as Error).message);
      setRemoving(false);
    }
  };

  return (
    <DialogPrimitive.Root open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          onOpenAutoFocus={(e) => { e.preventDefault(); title.current?.focus(); }}
          className="fixed inset-x-3 bottom-3 z-50 mx-auto max-h-[48svh] max-w-lg overflow-y-auto rounded-md bg-[#fffdf8] p-2.5 text-[#2b2024] shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-6 motion-reduce:animate-none lg:inset-x-auto lg:bottom-auto lg:left-[6vw] lg:top-[54%] lg:max-h-[70svh] lg:w-[30rem] lg:-translate-y-1/2 lg:p-3"
        >
          <div className="border-2 border-[#8a1230] px-5 py-5 lg:px-9 lg:py-8">
            <DialogPrimitive.Title ref={title} tabIndex={-1} className={`${bricolage.className} break-words text-2xl font-bold text-[#8a1230] outline-none lg:text-3xl`}>
              From {gift.sender}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="mt-3 whitespace-pre-wrap break-words text-lg leading-relaxed text-[#2b2024] lg:mt-4">
              {gift.message}
            </DialogPrimitive.Description>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {next && (
                <button type="button" onClick={next.open} className={`flex-1 whitespace-nowrap ${PRIMARY}`}>
                  {next.left ? `Open the next gift (${next.left} left)` : 'See the next gift'}
                </button>
              )}
              <button type="button" onClick={onClose} className={next ? `flex-1 whitespace-nowrap rounded-full border border-[#54102a]/30 px-6 py-3.5 text-center text-sm font-semibold text-[#54102a] transition-colors hover:border-[#54102a] ${FOCUS}` : PRIMARY}>
                Back to the tree
              </button>
            </div>
            <div className="mt-3 text-sm text-[#6b565d]">
              {asking ? (
                <p>
                  Remove this gift for good?{' '}
                  <button type="button" disabled={removing} onClick={remove} className={`font-semibold text-[#8a1230] underline underline-offset-4 disabled:opacity-60 ${FOCUS}`}>{removing ? 'Removing' : 'Remove'}</button>{' '}
                  <button type="button" disabled={removing} onClick={() => setAsking(false)} className={`ml-2 font-semibold text-[#54102a] underline underline-offset-4 ${FOCUS}`}>Keep it</button>
                </p>
              ) : (
                <button type="button" onClick={() => setAsking(true)} className={`underline underline-offset-4 ${FOCUS}`}>Remove this gift</button>
              )}
              {error && <p role="alert" className="mt-1 font-medium text-[#8a1230]">{error}</p>}
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
