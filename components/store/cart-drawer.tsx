'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X, Minus, Plus, ShoppingBag } from 'lucide-react';
import { itemPrice, needsDrinks, useCart } from '@/contexts/cart-context';
import { DrinkOptions } from '@/components/store/drink-options';

export function CartDrawer() {
  const { items, isOpen, closeCart, removeItem, updateQuantity, total, unpriced, count, table } = useCart();
  const list = useRef<HTMLDivElement>(null);

  // A set just added is last in the list, and its drinks still have to be chosen
  const last = items.at(-1);
  const toChoose = isOpen && last && needsDrinks(last) ? last.cartId : null;
  useEffect(() => {
    const line = toChoose && list.current?.lastElementChild;
    if (line instanceof HTMLElement) list.current!.scrollTop = line.offsetTop - list.current!.offsetTop - 16;
  }, [toChoose]);

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm"
          onClick={closeCart}
        />
      )}

      {/* Drawer */}
      <aside
        inert={!isOpen}
        className={`fixed top-0 right-0 h-dvh w-full sm:max-w-sm bg-white z-50 flex flex-col transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0 shadow-2xl' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#1A4B75]" />
            <h2 className="font-semibold text-[#1A4B75] text-sm uppercase tracking-widest">
              Cart {count > 0 && <span className="text-gray-400">({count})</span>}
            </h2>
          </div>
          <button
            onClick={closeCart}
            aria-label="Close cart" className="-mr-2 p-3 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Items */}
        <div ref={list} className="flex-1 overflow-y-auto py-4 px-5 space-y-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-center py-16">
              <ShoppingBag className="w-10 h-10 text-gray-200" />
              <p className="text-sm font-medium text-gray-400">Your cart is empty</p>
              <button
                onClick={closeCart}
                className="p-2 text-sm text-[#1A4B75] underline underline-offset-2"
              >
                Browse the menu
              </button>
            </div>
          ) : (
            items.map(item => (
              <div key={item.cartId} className="space-y-3 border-b border-gray-100 pb-4 last:border-0">
              <div className="flex gap-3 items-start">
                <div className="relative w-16 h-16 max-[359px]:w-14 max-[359px]:h-14 flex-shrink-0 rounded-md overflow-hidden bg-gray-50">
                  <Image src={item.image} alt={item.name} fill className="object-cover p-1" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#1A4B75] leading-tight line-clamp-2">
                    {item.name}
                  </p>
                  {item.hot && <p className="text-xs text-gray-500 mt-0.5">Hot</p>}
                  <p className="text-sm font-bold text-[#1A4B75] mt-1">
                    {itemPrice(item)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <button
                    onClick={() => removeItem(item.cartId)}
                    aria-label={`Remove ${item.name}`}
                    className="-mr-2 -mt-2 p-2.5 text-gray-400 hover:text-red-500 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <div className="flex items-center border border-gray-200 rounded-sm">
                    <button
                      onClick={() => updateQuantity(item.cartId, item.quantity - 1)}
                      aria-label={`One less ${item.name}`}
                      className="flex h-10 w-10 items-center justify-center hover:bg-gray-50 transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5 text-gray-600" />
                    </button>
                    <span className="text-sm font-semibold w-6 text-center text-[#1A4B75]">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQuantity(item.cartId, item.quantity + 1)}
                      aria-label={`One more ${item.name}`}
                      className="flex h-10 w-10 items-center justify-center hover:bg-gray-50 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-gray-600" />
                    </button>
                  </div>
                </div>
              </div>
              <DrinkOptions item={item} />
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-gray-100 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-gray-500">Total</span>
              <span className="text-base font-bold text-[#1A4B75]">${total.toFixed(2)}</span>
            </div>
            {unpriced.length > 0 && (
              <p className="!mt-1 text-xs text-gray-500">{unpriced.join(' and ')}: price at the counter.</p>
            )}
            <Link
              href="/checkout"
              onClick={closeCart}
              className="block w-full py-4 sm:py-3 bg-[#1A4B75] text-white text-sm font-bold uppercase tracking-widest hover:bg-[#1A4B75]/90 transition-colors rounded-sm text-center"
            >
              {table ? `Order to table ${table}` : 'Proceed to Checkout'}
            </Link>
          </div>
        )}
      </aside>
    </>
  );
}
