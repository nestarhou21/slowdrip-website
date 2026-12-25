/** The same levels, and the same wording, as the till, so they print on the cup label. */
export const SUGAR_LEVELS = ['0%', '25%', '50%', '75%', '100%'] as const;
export type Sugar = (typeof SUGAR_LEVELS)[number];

export const isSugar = (v: unknown): v is Sugar => SUGAR_LEVELS.includes(v as Sugar);

/** "Hot, 50% sugar", or nothing for things that are not drinks. */
export const itemOptions = (i: { hot?: boolean; size?: string; sugar?: string }) =>
  [i.hot && 'Hot', i.size && `Size ${i.size}`, i.sugar && `${i.sugar} sugar`].filter(Boolean).join(', ');
