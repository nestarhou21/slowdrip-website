import type { Sugar } from '@/lib/sugar';
import type { Zone } from '@/lib/table';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

/** Of one drink, in one order. The shop's server refuses more. */
export const MAX_QUANTITY = 50;

/** A drink that comes with a set. Always size L, like the seasonal drinks. */
export interface SetDrink {
  name: string;
  sugar: Sugar;
}

export interface OrderItem {
  menuItemId: number;
  name: string;
  size?: 'M' | 'L';
  /** Drinks only. */
  sugar?: Sugar;
  hot?: boolean;
  /** Chosen by the customer, and already in the price. */
  drinks?: SetDrink[];
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  items: OrderItem[];
  status: OrderStatus;
  total: number;
  createdAt: Date;
  /** 1 is the small chairs, 2 the big chairs. */
  zone?: Zone;
  table: string;
  /** Optional, so staff can call it out. */
  name?: string;
  /** What the customer told us. Staff still check it. */
  paid: boolean;
}
