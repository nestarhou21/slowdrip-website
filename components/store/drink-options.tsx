'use client';

import { useId } from 'react';
import { useCart, type CartItem } from '@/contexts/cart-context';
import { SUGAR_LEVELS } from '@/lib/sugar';

const PILL = 'flex min-h-10 items-center justify-center whitespace-nowrap rounded-sm border border-gray-200 px-1 text-xs font-semibold text-gray-600 transition-colors hover:border-[#1A4B75]/50 peer-checked:border-[#1A4B75] peer-checked:bg-[#1A4B75] peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#1A4B75]';

function Pick<T extends string>({ legend, of, options, value, onPick }: {
  legend: string;
  /** Read out only: several drinks on the page have the same question. */
  of: string;
  options: { value: T; label: string }[];
  value: T;
  onPick: (v: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-xs font-bold text-[#1A4B75]">{legend}<span className="sr-only"> {of}</span></legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1">
        {options.map(o => (
          <label key={o.value} className="min-w-0 cursor-pointer">
            <input type="radio" name={name} checked={value === o.value} onChange={() => onPick(o.value)} className="peer sr-only" />
            <span className={PILL}>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Size and sugar for one line of the order. The only place they are chosen. */
export function DrinkOptions({ item }: { item: CartItem }) {
  const { setSize, setSugar, splitItem } = useCart();
  const { M, L } = item.prices ?? {};
  const canSize = !!M && !!L && !!item.size;
  if (!item.size && !item.sugar) return null;
  return (
    <div className="space-y-2.5">
      {canSize ? (
        <Pick
          legend="Size"
          of={`of ${item.name}`}
          options={[{ value: 'M', label: `M $${M.toFixed(2)}` }, { value: 'L', label: `L $${L.toFixed(2)}` }]}
          value={item.size!}
          onPick={v => setSize(item.cartId, v as 'M' | 'L')}
        />
      ) : item.size && <p className="text-xs text-gray-600"><span className="font-bold text-[#1A4B75]">Size {item.size}</span> only</p>}
      {item.sugar && (
        <Pick
          legend="Sugar"
          of={`in ${item.name}`}
          options={SUGAR_LEVELS.map(s => ({ value: s, label: s }))}
          value={item.sugar}
          onPick={v => setSugar(item.cartId, v)}
        />
      )}
      {item.quantity > 1 && (
        <button type="button" onClick={() => splitItem(item.cartId)} className="-my-1 py-2 text-xs text-[#1A4B75] underline underline-offset-2">
          Make one of these different
        </button>
      )}
    </div>
  );
}
