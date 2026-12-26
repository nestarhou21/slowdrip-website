'use client';

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import type { Sugar } from '@/lib/sugar';
import { MAX_QUANTITY, type SetDrink } from '@/types/order';
import { TABLE_KEY, ZONE_KEY, cleanTable, cleanZone, type Zone } from '@/lib/table';

export interface CartItem {
  cartId: string;
  menuItemId: number;
  name: string;
  /** Not set for things without a cup size, such as s'mores. */
  size?: 'M' | 'L';
  /** Drinks only. */
  sugar?: Sugar;
  hot?: boolean;
  /** For a set: the drinks that come with it. Null until the customer has chosen. */
  drinks?: (SetDrink | null)[];
  /** What those drinks can be. */
  choices?: { name: string; image: string }[];
  /** What each size costs, so the size can be changed in the order. */
  prices?: { M?: number; L?: number };
  /** 0 when staff give the price at the counter. */
  price: number;
  image: string;
  quantity: number;
}

export const itemPrice = (i: Pick<CartItem, 'price' | 'quantity'>) =>
  i.price ? `$${(i.price * i.quantity).toFixed(2)}` : 'Price at the counter';

export const needsDrinks = (i: Pick<CartItem, 'drinks'>) => !!i.drinks?.includes(null);

interface CartContextValue {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'cartId' | 'quantity'>) => void;
  removeItem: (cartId: string) => void;
  updateQuantity: (cartId: string, quantity: number) => void;
  setSugar: (cartId: string, sugar: Sugar) => void;
  setSize: (cartId: string, size: 'M' | 'L') => void;
  /** Chooses one of the drinks in a set, counting from 0. */
  setDrink: (cartId: string, index: number, drink: SetDrink) => void;
  /** Takes one out of a line, so it can have its own size, sugar and drinks. */
  splitItem: (cartId: string) => void;
  clearCart: () => void;
  total: number;
  /** Names of things in the cart whose price is not in the total. */
  unpriced: string[];
  count: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  /** From the QR code on a table, or the last table they ordered to. */
  table: string | null;
  setTable: (table: string) => void;
  /** 1 is the small chairs, 2 the big chairs. */
  zone: Zone | null;
  setZone: (zone: Zone) => void;
  leaveTable: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [table, setTableState] = useState<string | null>(null);

  const [zone, setZoneState] = useState<Zone | null>(null);

  // Kept for this browser tab only, so tomorrow's order from home is not sent
  // to today's table.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const scanned = cleanTable(params.get('table'));
    const scannedZone = cleanZone(params.get('zone'));
    try {
      if (scanned) {
        sessionStorage.setItem(TABLE_KEY, scanned);
        // A card from before there were zones says nothing about the zone, so ask again
        if (scannedZone) sessionStorage.setItem(ZONE_KEY, scannedZone);
        else sessionStorage.removeItem(ZONE_KEY);
      }
      setTableState(scanned ?? cleanTable(sessionStorage.getItem(TABLE_KEY)));
      setZoneState(scanned ? scannedZone : cleanZone(sessionStorage.getItem(ZONE_KEY)));
    } catch {
      setTableState(scanned);
      setZoneState(scannedZone);
    }
  }, []);

  const setTable = useCallback((t: string) => {
    setTableState(t);
    try { sessionStorage.setItem(TABLE_KEY, t); } catch { /* storage is blocked */ }
  }, []);

  const setZone = useCallback((z: Zone) => {
    setZoneState(z);
    try { sessionStorage.setItem(ZONE_KEY, z); } catch { /* storage is blocked */ }
  }, []);

  const leaveTable = useCallback(() => {
    setTableState(null);
    setZoneState(null);
    try { sessionStorage.removeItem(TABLE_KEY); sessionStorage.removeItem(ZONE_KEY); } catch { /* storage is blocked */ }
    // Otherwise a refresh would read the table from the address again
    const url = new URL(window.location.href);
    if (url.searchParams.has('table')) {
      url.searchParams.delete('table');
      url.searchParams.delete('zone');
      window.history.replaceState(window.history.state, '', url);
    }
  }, []);

  const addItem = useCallback((item: Omit<CartItem, 'cartId' | 'quantity'>) => {
    setItems(prev => {
      // Every set is its own line, so its drinks are asked for each time
      const idx = item.drinks ? -1 : prev.findIndex(
        i => i.menuItemId === item.menuItemId && i.size === item.size && i.sugar === item.sugar
      );
      if (idx >= 0) {
        return prev.map((i, n) => n === idx ? { ...i, quantity: Math.min(i.quantity + 1, MAX_QUANTITY) } : i);
      }
      return [...prev, { ...item, cartId: `${item.menuItemId}-${item.size ?? 'one'}-${item.sugar ?? ''}-${prev.length}-${Date.now()}`, quantity: 1 }];
    });
    // Phones get the bar at the bottom instead (see cart-bar.tsx), except for a
    // set, which still needs its drinks chosen
    if (item.drinks || window.matchMedia('(min-width: 640px)').matches) setIsOpen(true);
  }, []);

  const removeItem = useCallback((cartId: string) => {
    setItems(prev => prev.filter(i => i.cartId !== cartId));
  }, []);

  const updateQuantity = useCallback((cartId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems(prev => prev.filter(i => i.cartId !== cartId));
    } else {
      setItems(prev => prev.map(i => i.cartId === cartId ? { ...i, quantity: Math.min(quantity, MAX_QUANTITY) } : i));
    }
  }, []);

  const setSugar = useCallback((cartId: string, sugar: Sugar) => {
    setItems(prev => prev.map(i => i.cartId === cartId ? { ...i, sugar } : i));
  }, []);

  const setSize = useCallback((cartId: string, size: 'M' | 'L') => {
    setItems(prev => prev.map(i => i.cartId === cartId && i.prices?.[size] ? { ...i, size, price: i.prices[size] } : i));
  }, []);

  const setDrink = useCallback((cartId: string, index: number, drink: SetDrink) => {
    setItems(prev => prev.map(i => i.cartId === cartId ? { ...i, drinks: i.drinks?.map((d, n) => n === index ? drink : d) } : i));
  }, []);

  const splitItem = useCallback((cartId: string) => {
    setItems(prev => prev.flatMap(i => i.cartId === cartId && i.quantity > 1
      ? [{ ...i, quantity: i.quantity - 1 }, { ...i, quantity: 1, cartId: `${cartId}-${prev.length}-${Date.now()}` }]
      : [i]));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const unpriced = [...new Set(items.filter(i => !i.price).map(i => i.name))];
  const count = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider value={{
      items, addItem, removeItem, updateQuantity, setSugar, setSize, setDrink, splitItem, clearCart,
      total, unpriced, count, isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      table, setTable, zone, setZone, leaveTable,
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
