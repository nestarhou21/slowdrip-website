'use client';

import { usePathname } from 'next/navigation';
import { useCart } from '@/contexts/cart-context';

/**
 * On phones the cart would cover the whole menu after every tap, so adding
 * something shows this bar at the bottom instead. Bigger screens open the cart.
 */
export function CartBar() {
  const { count, total, isOpen, openCart } = useCart();
  if (usePathname() !== '/menu' || !count || isOpen) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-white via-white/90 to-transparent px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] sm:hidden">
      <button
        onClick={openCart}
        className="flex min-h-14 w-full items-center justify-between rounded-xl bg-[#1A4B75] px-5 text-base font-bold text-white shadow-lg active:bg-[#153d5f]"
      >
        <span aria-live="polite">View order ({count})</span>
        <span>${total.toFixed(2)}</span>
      </button>
    </div>
  );
}
