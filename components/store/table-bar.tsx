'use client';

import { useCart } from '@/contexts/cart-context';
import { placeName } from '@/lib/table';

/** Tells someone who scanned a table's QR code where their order will go. */
export function TableBar() {
  const { table, zone, leaveTable } = useCart();
  if (!table) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-0 bg-[#54102a] px-4 py-2.5 text-center text-sm text-white">
      <p><span className="font-bold">You&apos;re at {placeName(zone, table)}.</span> Order here and we&apos;ll bring it to you.</p>
      <button onClick={leaveTable} className="-my-1 min-h-9 px-2 text-[#f6dbe2] underline underline-offset-2 hover:text-white">
        Not at this table
      </button>
    </div>
  );
}
