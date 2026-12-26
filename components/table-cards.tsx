'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Printer } from 'lucide-react';
import { bricolage } from '@/lib/fonts';
import { qrBox, qrPath } from '@/lib/qr';
import { ZONES, type Zone } from '@/lib/table';

// Always the live address, even when the cards are printed from a test copy
const SITE = 'https://www.slowdrip.cafe';
const MAX_CARDS = 60;

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, Math.floor(n) || low));

/** Print sheet for staff: four table cards on each A4 page. */
export function TableCards() {
  const [zone, setZone] = useState<Zone>('1');
  const [first, setFirst] = useState('1');
  const [last, setLast] = useState(String(ZONES[0].tables));

  const from = clamp(Number(first), 1, 999);
  const to = clamp(Number(last), from, Math.min(999, from + MAX_CARDS - 1));
  const tables = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const pages = Array.from({ length: Math.ceil(tables.length / 4) }, (_, i) => tables.slice(i * 4, i * 4 + 4));

  const field = 'mt-1 block w-24 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1A4B75]';

  return (
    <main className="min-h-screen bg-gray-200 pb-10 print:min-h-0 print:bg-white print:pb-0">
      <style>{'@media print { @page { size: A4 portrait; margin: 0 } }'}</style>

      <div className="bg-white px-5 py-6 print:hidden">
        <div className="mx-auto max-w-[210mm]">
          <h1 className={`${bricolage.className} text-3xl font-bold tracking-tight text-[#1A4B75]`}>Table QR cards</h1>
          <p className="mt-2 max-w-[60ch] text-base text-gray-600">
            Choose the zone and its table numbers, print on A4 and cut along the dotted lines. Put each card on the table with the same number.
          </p>
          <div className="mt-5 flex flex-wrap items-end gap-4">
            <label className="text-sm font-semibold text-gray-700">
              Zone
              <select
                value={zone}
                onChange={(e) => {
                  const picked = ZONES.find((z) => z.id === e.target.value)!;
                  setZone(picked.id);
                  setFirst('1');
                  setLast(String(picked.tables));
                }}
                className={field.replace('w-24', 'w-52')}
              >
                {ZONES.map((z) => <option key={z.id} value={z.id}>Zone {z.id}, {z.chairs.toLowerCase()}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold text-gray-700">
              First table
              <input type="number" min={1} max={999} value={first} onChange={(e) => setFirst(e.target.value)} className={field} />
            </label>
            <label className="text-sm font-semibold text-gray-700">
              Last table
              <input type="number" min={1} max={999} value={last} onChange={(e) => setLast(e.target.value)} className={field} />
            </label>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 rounded-lg bg-[#1A4B75] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#153d5f] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1A4B75] focus-visible:ring-offset-2"
            >
              <Printer className="h-5 w-5" aria-hidden />
              Print {tables.length === 1 ? '1 card' : `${tables.length} cards`}
            </button>
          </div>
        </div>
      </div>

      {/* The sheets are real A4 size, so phones see them shrunk to fit */}
      <div className="overflow-x-auto max-md:[zoom:0.38] print:overflow-visible print:[zoom:1]">
        {pages.map((page) => (
          <div
            key={page[0]}
            className="mx-auto mt-6 grid h-[296mm] w-[210mm] break-after-page grid-cols-2 grid-rows-2 overflow-hidden bg-white last:break-after-auto print:mt-0"
          >
            {page.map((table, i) => (
              <section
                key={table}
                className={`flex flex-col items-center justify-between border-dashed border-gray-300 px-[9mm] py-[9mm] text-center text-[#1A4B75] ${i % 2 ? '' : 'border-r'} ${i < 2 ? 'border-b' : ''}`}
              >
                <Image src="/asset/Logo/black_logo.png" alt="Slow Drip" width={220} height={48} loading="eager" className="h-[20mm] w-auto" />
                <h2 className={`${bricolage.className} text-[10.5mm] font-bold leading-none tracking-tight`}>Scan to order</h2>
                <svg viewBox={`0 0 ${qrBox} ${qrBox}`} className="h-[62mm] w-[62mm]" shapeRendering="crispEdges" role="img" aria-label={`QR code for zone ${zone}, table ${table}`}>
                  <path d={qrPath(`${SITE}/t/${zone}-${table}`)} fill="#000" />
                </svg>
                <p className="text-[4mm] leading-snug text-gray-700">Order on your phone and we&apos;ll bring it to you. Pay at the counter.</p>
                <p className={`${bricolage.className} text-[9mm] font-bold leading-none`}>Zone {zone}, table {table}</p>
              </section>
            ))}
          </div>
        ))}
      </div>
    </main>
  );
}
