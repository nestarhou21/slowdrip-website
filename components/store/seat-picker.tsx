'use client';

import { useState } from 'react';
import { Armchair } from 'lucide-react';
import { useCart } from '@/contexts/cart-context';
import { ZONES, type Zone } from '@/lib/table';

const TILE = 'border border-gray-200 text-gray-600 transition-colors hover:border-[#1A4B75]/50 peer-checked:border-[#1A4B75] peer-checked:bg-[#1A4B75] peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#1A4B75]';

/** Zone first, then the table number, so the barista knows where to bring the order. */
export function SeatPicker({ onPick }: { onPick: () => void }) {
  const { zone, table, setZone, setTable } = useCart();
  // Stays open after a choice, so a wrong tap is easy to put right
  const [open, setOpen] = useState(false);
  const chosen = ZONES.find(z => z.id === zone);

  if (chosen && table && !open) {
    return (
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-lg font-bold text-[#1A4B75]">Zone {chosen.id}, table {table}</p>
          <p className="text-sm text-gray-600">{chosen.chairs}</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="-my-2 py-2 text-sm text-[#1A4B75] underline underline-offset-2">
          Change table
        </button>
      </div>
    );
  }

  const numbers = Array.from({ length: chosen?.tables ?? 0 }, (_, i) => String(i + 1));
  if (chosen && table && !numbers.includes(table)) numbers.push(table);

  function pickZone(id: Zone) {
    setOpen(true);
    setZone(id);
    onPick();
  }

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="text-sm font-bold text-[#1A4B75]">Where are you sitting?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {ZONES.map((z, i) => (
            <label key={z.id} className="cursor-pointer">
              <input type="radio" name="zone" checked={zone === z.id} onChange={() => pickZone(z.id)} className="peer sr-only" />
              <span className={`flex h-full flex-col items-center rounded-sm px-2 py-3 text-center ${TILE}`}>
                <span className="flex h-10 items-end"><Armchair className={i ? 'h-10 w-10' : 'h-6 w-6'} strokeWidth={i ? 1.4 : 1.8} aria-hidden /></span>
                <span className="mt-2 text-base font-bold">Zone {z.id}</span>
                <span className="text-sm">{z.chairs}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {chosen && (
        <fieldset>
          <legend className="text-sm font-bold text-[#1A4B75]">Table number in zone {chosen.id}</legend>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {numbers.map(n => (
              <label key={n} className="cursor-pointer">
                <input type="radio" name="table" checked={table === n} onChange={() => { setOpen(true); setTable(n); onPick(); }} className="peer sr-only" />
                <span className={`flex min-h-12 items-center justify-center rounded-sm text-lg font-bold ${TILE}`}>{n}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}
