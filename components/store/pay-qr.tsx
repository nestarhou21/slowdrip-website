import { Download } from 'lucide-react';

const QR = '/asset/aba-khqr.png';

/**
 * The shop's KHQR code. It holds no amount, so the customer types it in, and
 * nothing here can tell whether they paid: they say so, and staff check.
 */
export function PayQr({ total, unpriced }: { total: number; unpriced: string[] }) {
  return (
    <div className="rounded-sm border border-gray-200 bg-[#FAF9F6] p-4 text-center">
      {unpriced.length > 0 ? (
        <p className="text-sm leading-relaxed text-gray-600">Ask our team for the full price before you pay. {unpriced.join(' and ')} {unpriced.length > 1 ? 'are' : 'is'} not in the total yet.</p>
      ) : (
        <p className="text-sm text-gray-600">Pay by QR: <span className="text-base font-bold text-[#1A4B75]">${total.toFixed(2)}</span></p>
      )}
      {/* Shown as it is: the usual image shrinking can blur a QR code */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={QR} width={412} height={559} alt="KHQR payment code for Slow Drip, account name Dichcharnay Hou" className="mx-auto mt-3 h-auto w-56 max-w-full rounded-2xl border border-gray-200" />
      <a href={QR} download="slow-drip-pay.png" className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border border-[#1A4B75] px-5 text-sm font-bold text-[#1A4B75] transition-colors hover:bg-[#1A4B75] hover:text-white">
        <Download className="h-4 w-4" /> Save QR
      </a>
      <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-gray-600">Paying on this phone? Save the QR, then open it from your photos in the scan screen of your bank app.</p>
    </div>
  );
}
