/** The table a customer is sitting at, from the QR code on it. */
export const TABLE_KEY = 'slowdrip-table';

/** A table number such as 5 or A2, or null for anything else. */
export function cleanTable(value: unknown): string | null {
  const t = String(value ?? '').trim().toUpperCase();
  return /^[A-Z0-9]{1,4}$/.test(t) ? t : null;
}
