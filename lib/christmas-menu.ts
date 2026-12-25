import type { MenuItem } from '@/types/menu';

export const CHRISTMAS_CATEGORY = 'Christmas Campaign';
export const isChristmas = (category: string) => /christmas/i.test(category);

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
  { id: 9001, name: 'Strawberry Cream Matcha', priceM: '', priceL: '$3.99', category: CHRISTMAS_CATEGORY, image: photo('pink-cream-matcha.webp'), description: 'Iced matcha latte under pink strawberry cream and red berry crumbs', drink: true },
  { id: 9002, name: 'Marshmallow Chocolate', priceM: '', priceL: '$3.99', category: CHRISTMAS_CATEGORY, image: photo('marshmallow-chocolate.webp'), description: 'Iced chocolate with pink cream and toasted marshmallows', drink: true },
  { id: 9003, name: 'Matcha Cream Latte', priceM: '', priceL: '$3.99', category: CHRISTMAS_CATEGORY, image: photo('matcha-cream-latte.webp'), description: 'Iced latte with matcha cream and a dusting of matcha', drink: true },
  { id: 9004, name: 'Toasted Cream Latte', priceM: '', priceL: '$3.99', category: CHRISTMAS_CATEGORY, image: photo('toasted-cream-latte.webp'), description: 'Iced latte with toasted cream and chocolate chips', drink: true },
  { id: 9005, name: "S'mores", priceM: '', category: CHRISTMAS_CATEGORY, image: photo('smores.svg'), description: 'Toasted marshmallow and chocolate between two biscuits', noSize: true },
  { id: 9006, name: 'DIY Christmas Tree', priceM: '', category: CHRISTMAS_CATEGORY, image: '/asset/christmas/campaign.jpg', description: 'Decorate a little tree at your table. We bring the tree and a tray for your pieces', noSize: true },
];
