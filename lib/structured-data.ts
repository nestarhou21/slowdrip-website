import type { MenuItem } from '@/types/menu';
import { SHOP, SITE } from './shop';

/** schema.org facts for search engines. Only say what the page itself shows. */
export const cafeData = {
  '@context': 'https://schema.org',
  '@type': 'CafeOrCoffeeShop',
  '@id': `${SITE}/#cafe`,
  name: SHOP.name,
  alternateName: ['Slow Drip', 'Slowdrip'],
  description: 'Cafe in Chroy Chongva, Phnom Penh, serving coffee, matcha and tea every day.',
  url: SITE,
  image: [`${SITE}/asset/herosection/coffe-herosection.jpg`, `${SITE}/asset/photoshoot_outdoor/four-drink.jpg`],
  logo: `${SITE}/logo.jpg`,
  telephone: SHOP.phoneIntl,
  address: {
    '@type': 'PostalAddress',
    streetAddress: `${SHOP.street}, ${SHOP.area}`,
    addressLocality: SHOP.city,
    addressCountry: 'KH',
  },
  geo: { '@type': 'GeoCoordinates', latitude: SHOP.lat, longitude: SHOP.lng },
  hasMap: SHOP.map,
  openingHoursSpecification: {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    opens: SHOP.opens,
    closes: SHOP.closes,
  },
  servesCuisine: ['Coffee', 'Matcha', 'Tea'],
  priceRange: '$',
  menu: `${SITE}/menu`,
  sameAs: [SHOP.instagram, SHOP.tiktok],
};

const number = (price?: string) => (price ? Number(price.replace('$', '')) : 0);

export function menuData(items: MenuItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Menu',
    '@id': `${SITE}/menu#menu`,
    name: 'Slow Drip menu',
    url: `${SITE}/menu`,
    hasMenuSection: [...new Set(items.map((i) => i.category))].map((category) => ({
      '@type': 'MenuSection',
      name: category,
      hasMenuItem: items.filter((i) => i.category === category).map((i) => {
        const offers = [['M', number(i.priceM)], ['L', number(i.priceL)]]
          .filter(([, price]) => price)
          .map(([size, price]) => ({
            '@type': 'Offer',
            ...(i.noSize ? {} : { name: `Size ${size}` }),
            price: (price as number).toFixed(2),
            priceCurrency: 'USD',
          }));
        return {
          '@type': 'MenuItem',
          name: i.name,
          ...(i.description && { description: i.description }),
          ...(offers.length && { offers }),
        };
      }),
    })),
  };
}

export interface MenuGroup { category: string; count: number; from: number; to: number; names: string[] }

/** Each part of the menu with its real price range, so written prices never go stale. */
export function menuGroups(items: MenuItem[]): MenuGroup[] {
  return [...new Set(items.map((i) => i.category))].map((category) => {
    const list = items.filter((i) => i.category === category);
    const prices = list.flatMap((i) => [number(i.priceM), number(i.priceL)]).filter(Boolean);
    return {
      category,
      count: list.length,
      from: prices.length ? Math.min(...prices) : 0,
      to: prices.length ? Math.max(...prices) : 0,
      names: list.map((i) => i.name),
    };
  });
}
