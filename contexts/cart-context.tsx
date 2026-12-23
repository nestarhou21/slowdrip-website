'use client';

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { TABLE_KEY, cleanTable } from '@/lib/table';

export interface CartItem {
  cartId: string;
  menuItemId: number;
  name: string;
  /** Not set for things without a cup size, such as s'mores. */
  size?: 'M' | 'L';
  price: number;
  image: string;
  quantity: number;
  notDrink?: boolean;
}

interface CartContextValue {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'cartId' | 'quantity'>) => void;
  removeItem: (cartId: string) => void;
  updateQuantity: (cartId: string, quantity: number) => void;
  clearCart: () => void;
  total: number;
  count: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  /** Set when the customer scanned the QR code on a table. */
  table: string | null;
  leaveTable: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [table, setTable] = useState<string | null>(null);

  // Kept for this browser tab only, so tomorrow's order from home is not sent
  // to today's table.
  useEffect(() => {
    try {
      const scanned = cleanTable(new URLSearchParams(window.location.search).get('table'));
      if (scanned) sessionStorage.setItem(TABLE_KEY, scanned);
      setTable(scanned ?? cleanTable(sessionStorage.getItem(TABLE_KEY)));
    } catch {
      setTable(cleanTable(new URLSearchParams(window.location.search).get('table')));
    }
  }, []);

  const leaveTable = useCallback(() => {
    setTable(null);
    try { sessionStorage.removeItem(TABLE_KEY); } catch { /* storage is blocked */ }
    // Otherwise a refresh would read the table from the address again
    const url = new URL(window.location.href);
    if (url.searchParams.has('table')) {
      url.searchParams.delete('table');
      window.history.replaceState(window.history.state, '', url);
    }
  }, []);

  const addItem = useCallback((item: Omit<CartItem, 'cartId' | 'quantity'>) => {
    setItems(prev => {
      const idx = prev.findIndex(
        i => i.menuItemId === item.menuItemId && i.size === item.size
      );
      if (idx >= 0) {
        return prev.map((i, n) => n === idx ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...item, cartId: `${item.menuItemId}-${item.size ?? 'one'}-${Date.now()}`, quantity: 1 }];
    });
    // Phones get the bar at the bottom instead (see cart-bar.tsx)
    if (window.matchMedia('(min-width: 640px)').matches) setIsOpen(true);
  }, []);

  const removeItem = useCallback((cartId: string) => {
    setItems(prev => prev.filter(i => i.cartId !== cartId));
  }, []);

  const updateQuantity = useCallback((cartId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems(prev => prev.filter(i => i.cartId !== cartId));
    } else {
      setItems(prev => prev.map(i => i.cartId === cartId ? { ...i, quantity } : i));
    }
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const count = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider value={{
      items, addItem, removeItem, updateQuantity, clearCart,
      total, count, isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      table, leaveTable,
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
