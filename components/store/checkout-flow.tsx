'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, ChevronRight, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { itemPrice, useCart } from '@/contexts/cart-context';
import { SUGAR_LEVELS, itemOptions, type Sugar } from '@/lib/sugar';
import { NAME_MAX, cleanName, cleanTable } from '@/lib/table';

type Placed = { number: string; table: string; name?: string; lines: string[]; paid: boolean; total: number; unpriced: string[] };

const PAYMENT = [
  { paid: false, title: 'Not paid yet', text: 'Pay at the counter' },
  { paid: true, title: 'Already paid', text: 'Our team will check' },
];

/** Orders inside the garden: what, which table, whether it is paid, and a name if they like. Nothing else. */
export function CheckoutFlow() {
  const { items, total, unpriced, updateQuantity, setSugar, removeItem, clearCart, table, setTable, leaveTable } = useCart();
  const [typed, setTyped] = useState('');
  const [name, setName] = useState('');
  const [paid, setPaid] = useState(false);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const tableInput = useRef<HTMLInputElement>(null);

  // Without this, a phone stays scrolled down and the order number is never seen
  useEffect(() => { if (placed) window.scrollTo({ top: 0, behavior: 'instant' }); }, [placed]);

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const at = table ?? cleanTable(typed);
    if (!at) {
      setError(typed.trim() ? 'Check the table number. It looks like 5 or A2.' : 'Add your table number.');
      tableInput.current?.focus();
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map(({ menuItemId, name, size, sugar, hot, price, quantity }) => ({ menuItemId, name, size, sugar, hot, price, quantity })),
          table: at,
          name,
          paid,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.orderId) throw new Error(data?.error);
      setPlaced({
        number: data.orderId, table: at, name: cleanName(name), paid, total, unpriced,
        lines: items.map(i => `${i.quantity} × ${i.name}${itemOptions(i) ? ` (${itemOptions(i)})` : ''}`),
      });
      setTable(at);
      clearCart();
    } catch (err) {
      const known = err instanceof Error && !(err instanceof TypeError) && err.message;
      setError(known || 'Something went wrong. Please try again or ask our staff.');
    } finally {
      setSubmitting(false);
    }
  }

  if (placed) {
    return (
      <div className="min-h-[70vh] bg-[#FAF9F6] px-4 py-10 sm:py-16">
        <div className="mx-auto flex max-w-sm flex-col items-center gap-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#1A4B75]">
            <Check className="h-8 w-8 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#1A4B75]">Order placed</h1>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              {placed.name ? `Thank you, ${placed.name}. ` : ''}Stay in your seat. We&apos;ll bring it to table {placed.table}.
            </p>
          </div>
          <div className="w-full rounded-sm bg-[#1A4B75] px-4 py-5 text-white">
            <p className="text-sm">Your order number</p>
            <p className="mt-1 text-3xl font-bold tracking-wide">{placed.number}</p>
          </div>
          <dl className="w-full space-y-3 rounded-sm border border-gray-100 bg-white p-5 text-sm">
            <div className="space-y-1 border-b border-gray-100 pb-3 text-left">
              <dt className="sr-only">Items</dt>
              {placed.lines.map((l, n) => <dd key={n} className="font-semibold text-[#1A4B75]">{l}</dd>)}
            </div>
            {[
              ...(placed.name ? [['Name', placed.name]] : []),
              ['Table', placed.table],
              ['Payment', placed.paid ? 'Paid, our team will check' : 'Not paid yet'],
              ['Total', `$${placed.total.toFixed(2)}`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-gray-500">{k}</dt>
                <dd className="min-w-0 break-words text-right font-semibold text-[#1A4B75]">{v}</dd>
              </div>
            ))}
            {placed.unpriced.length > 0 && (
              <p className="border-t border-gray-100 pt-3 text-left text-xs leading-relaxed text-gray-600">
                {placed.unpriced.join(' and ')}: our team will tell you the price.
              </p>
            )}
          </dl>
          {!placed.paid && (
            <p className="text-sm leading-relaxed text-gray-600">Pay at the counter and tell us you&apos;re at table {placed.table}.</p>
          )}
          <Link href="/menu" className="rounded-sm bg-[#1A4B75] px-10 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#1A4B75]/90">
            Order something else
          </Link>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <ShoppingBag className="h-12 w-12 text-gray-200" />
        <p className="font-medium text-gray-500">Your cart is empty.</p>
        <Link href="/menu" className="rounded-sm bg-[#1A4B75] px-8 py-3 text-sm font-bold text-white transition-colors hover:bg-[#1A4B75]/90">
          Browse the menu
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] px-4 py-6 sm:py-10">
      <form onSubmit={placeOrder} noValidate className="mx-auto max-w-xl space-y-6">
        <h1 className="text-2xl font-bold text-[#1A4B75]">Your order</h1>

        <div className="divide-y divide-gray-100 rounded-sm border border-gray-100 bg-white">
          {items.map(item => (
            <div key={item.cartId} className="flex flex-wrap items-center gap-3 p-3 sm:gap-4 sm:p-4">
              <div className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-sm bg-gray-50">
                <Image src={item.image} alt="" fill sizes="56px" className="object-cover p-1" />
              </div>
              <div className="min-w-28 flex-1">
                <p className="line-clamp-2 text-sm font-semibold leading-tight text-[#1A4B75]">{item.name}</p>
                {(item.hot || item.size) && <p className="text-xs text-gray-500">{itemOptions({ hot: item.hot, size: item.size })}</p>}
                {item.sugar && (
                  <label className="relative -my-0.5 inline-flex h-9 items-center text-xs text-gray-500">
                    Sugar
                    <select
                      value={item.sugar}
                      onChange={e => setSugar(item.cartId, e.target.value as Sugar)}
                      aria-label={`Sugar for ${item.name}`}
                      className="ml-1 cursor-pointer rounded-sm bg-transparent py-1 text-base font-semibold text-[#1A4B75] underline underline-offset-2 sm:text-xs"
                    >
                      {SUGAR_LEVELS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </label>
                )}
                <p className="mt-0.5 text-xs font-bold text-[#1A4B75]">{itemPrice(item)}</p>
              </div>
              <div className="ml-auto flex items-center gap-0.5 sm:gap-2">
                <div className="flex items-center rounded-sm border border-gray-200">
                  <button type="button" onClick={() => updateQuantity(item.cartId, item.quantity - 1)} aria-label={`One less ${item.name}`} className="flex h-10 w-10 items-center justify-center transition-colors hover:bg-gray-50">
                    <Minus className="h-3.5 w-3.5 text-gray-600" />
                  </button>
                  <span className="w-6 text-center text-xs font-bold text-[#1A4B75]">{item.quantity}</span>
                  <button type="button" onClick={() => updateQuantity(item.cartId, item.quantity + 1)} aria-label={`One more ${item.name}`} className="flex h-10 w-10 items-center justify-center transition-colors hover:bg-gray-50">
                    <Plus className="h-3.5 w-3.5 text-gray-600" />
                  </button>
                </div>
                <button type="button" onClick={() => removeItem(item.cartId)} aria-label={`Remove ${item.name}`} className="-mr-2 p-2.5 text-gray-400 transition-colors hover:text-red-500">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-6 rounded-sm border border-gray-100 bg-white p-5">
          {table ? (
            <div className="flex items-center justify-between gap-4">
              <p className="text-lg font-bold text-[#1A4B75]">Table {table}</p>
              <button type="button" onClick={() => { setTyped(''); leaveTable(); }} className="-my-2 py-2 text-sm text-[#1A4B75] underline underline-offset-2">
                Change table
              </button>
            </div>
          ) : (
            <div>
              <label htmlFor="table" className="text-sm font-bold text-[#1A4B75]">Table number</label>
              <input
                ref={tableInput}
                id="table"
                value={typed}
                onChange={e => { setTyped(e.target.value); setError(''); }}
                maxLength={6}
                autoComplete="off"
                autoCapitalize="characters"
                aria-describedby="table-hint"
                className="mt-2 block w-full rounded-sm border border-gray-300 px-4 py-3 text-lg font-bold text-[#1A4B75] focus:border-[#1A4B75] focus:outline-none focus:ring-1 focus:ring-[#1A4B75]"
              />
              <p id="table-hint" className="mt-1.5 text-xs text-gray-500">It&apos;s on the card on your table.</p>
            </div>
          )}

          <div>
            <label htmlFor="name" className="text-sm font-bold text-[#1A4B75]">Your name <span className="font-normal text-gray-500">(optional)</span></label>
            <input
              id="name"
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={NAME_MAX}
              autoComplete="given-name"
              className="mt-2 block w-full rounded-sm border border-gray-300 px-4 py-3 text-base text-[#1A4B75] focus:border-[#1A4B75] focus:outline-none focus:ring-1 focus:ring-[#1A4B75]"
            />
          </div>

          <fieldset>
            <legend className="text-sm font-bold text-[#1A4B75]">Payment</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {PAYMENT.map(o => (
                <label key={o.title} className="cursor-pointer">
                  <input type="radio" name="payment" checked={paid === o.paid} onChange={() => setPaid(o.paid)} className="peer sr-only" />
                  <span className="block h-full rounded-sm border border-gray-200 px-3 py-3 text-center text-gray-600 transition-colors hover:border-[#1A4B75]/40 peer-checked:border-[#1A4B75] peer-checked:bg-[#1A4B75] peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#1A4B75]">
                    <span className="block text-sm font-bold">{o.title}</span>
                    <span className="mt-0.5 block text-xs opacity-80">{o.text}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="px-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-500">Total</span>
            <span className="text-xl font-bold text-[#1A4B75]">${total.toFixed(2)}</span>
          </div>
          {unpriced.length > 0 && (
            <p className="mt-1 text-xs text-gray-500">{unpriced.join(' and ')}: our team will tell you the price.</p>
          )}
        </div>

        {error && <p role="alert" className="text-center text-sm font-medium text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-sm bg-[#1A4B75] py-4 text-base font-bold text-white transition-colors hover:bg-[#1A4B75]/90 disabled:opacity-60"
        >
          {submitting ? 'Placing your order' : <>Place order <ChevronRight className="h-4 w-4" /></>}
        </button>
        {submitting && <p role="status" className="!mt-2 text-center text-sm text-gray-500">This can take up to 30 seconds. Keep this page open.</p>}
      </form>
    </div>
  );
}
