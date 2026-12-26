import type { MenuItem } from '@/types/menu';

export const CHRISTMAS_CATEGORY = 'Christmas Campaign';
export const isChristmas = (category: string) => /christmas/i.test(category);

/** Seasonal drinks that come with one s'mores set. The customer chooses each one (owner, 26 Dec 2026). */
export const SET_DRINKS = 2;
export const isSmoresSet = (name: string) => /s.?mores/i.test(name);

const photo = (file: string) => `/asset/christmas/menu/${file}`;

/**
 * The Christmas part of the menu.
 *
 * The seasonal drinks are sold in L only, so they have a `priceL` and no `priceM`.
 * With neither price an item can still be ordered: it says "Price at the
 * counter", and staff are told to add the price. Set `priceM` once there is one.
 *
 * Once the POS has its own Christmas category, that list is used instead (see
 * menu-api.ts) and this one only lends its photos, matched by name.
 */
export const christmasMenu: MenuItem[] = [
  { id: 9001, name: 'Slow Drip Marshmallow', priceM: '', priceL: '$3.99', category: CHRISTMAS_CATEGORY, image: photo('slow-drip-marshmallow.webp'), description: 'Toasted marshmallow and crunchy chocolate pearls', drink: true },
  { id: 9002, name: 'Matcha Velvet Cream', priceM: '', priceL: '$3.99', category: CHRISTMAS_CATEGORY, image: photo('matcha-velvet-cream.webp'), description: 'Matcha under pink cream and soft marshmallows', drink: true },
  { id: 9003, name: 'Chocolate Marshmallow', priceM: '', priceL: '$3.99', category: CHRISTMAS_CATEGORY, image: photo('chocolate-marshmallow.webp'), description: 'Chocolate under pink cream and toasted marshmallows', drink: true },
  { id: 9004, name: 'Earl Grey Winter Matcha', priceM: '', priceL: '$3.99', category: CHRISTMAS_CATEGORY, image: photo('earl-grey-winter-matcha.webp'), description: 'Earl Grey and matcha under soft matcha cream', drink: true },
  { id: 9005, name: "S'mores Set", priceM: '', category: CHRISTMAS_CATEGORY, image: photo('smores.svg'), description: 'Toasted marshmallow and chocolate between two biscuits, with 2 seasonal drinks of your choice', noSize: true, drinksIncluded: SET_DRINKS },
  { id: 9006, name: 'DIY Christmas Tree', priceM: '', category: CHRISTMAS_CATEGORY, image: '/asset/christmas/campaign.jpg', description: 'Decorate a little tree at your table. We bring the tree and a tray for your pieces', noSize: true },
];
