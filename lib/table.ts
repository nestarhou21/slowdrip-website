/** Where a customer is sitting, from the QR code on the table or what they chose. */
export const TABLE_KEY = 'slowdrip-table';
export const ZONE_KEY = 'slowdrip-zone';

export type Zone = '1' | '2';

/**
 * The two seating areas. `tables` is how many tables each one has: customers
 * are shown numbers 1 to that. Table numbers may repeat in both zones, so a
 * table is only found by its zone and number together.
 */
export const ZONES: { id: Zone; chairs: string; tables: number }[] = [
  { id: '1', chairs: 'Small chairs', tables: 10 },
  { id: '2', chairs: 'Big chairs', tables: 10 },
];

export function cleanZone(value: unknown): Zone | null {
  const z = String(value ?? '').trim();
  return ZONES.find((zone) => zone.id === z)?.id ?? null;
}

/** "zone 1, table 5", or "table 5" from a table card printed before there were zones. */
export const placeName = (zone: Zone | null | undefined, table: string) => (zone ? `zone ${zone}, table ${table}` : `table ${table}`);

export const chairsIn = (zone: Zone) => ZONES.find((z) => z.id === zone)!.chairs;

/** A table number such as 5 or A2, or null for anything else. */
export function cleanTable(value: unknown): string | null {
  const t = String(value ?? '').trim().toUpperCase();
  return /^[A-Z0-9]{1,4}$/.test(t) ? t : null;
}

export const NAME_MAX = 40;

/** The name a customer gave, on one line, or nothing. */
export function cleanName(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || undefined;
}
