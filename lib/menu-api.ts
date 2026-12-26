import type { MenuItem } from '@/types/menu';
import { menuItems as staticMenu } from './menu-data';
import { SET_DRINKS, christmasMenu, isChristmas, isSmoresSet } from './christmas-menu';

const fallbackMenu = [...christmasMenu, ...staticMenu.map((i): MenuItem => ({ ...i, drink: true }))];

const POS_API_URL = process.env.POS_API_URL ?? 'http://localhost:8000/api';

interface PublicMenuProduct {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  type: string;
  category: string;
  base_price: number;
  variants: { size: string; price: number }[];
}

// Local images for the original drinks, used when a POS product has no photo
const fallbackImages = new Map(fallbackMenu.map((i) => [i.name.toLowerCase(), i.image]));

const fmt = (n: number) => `$${n.toFixed(2)}`;

/**
 * Loads the menu from the POS backend (products marked "Show on Website"
 * in the admin portal). Falls back to the static menu if the POS is
 * unreachable so the website never shows an empty menu.
 */
export async function getMenuItems(): Promise<MenuItem[]> {
  try {
    const res = await fetch(`${POS_API_URL}/public/menu`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) throw new Error(`Menu fetch failed with status ${res.status}`);

    const json = await res.json();
    const products: PublicMenuProduct[] = json.data ?? [];
    if (products.length === 0) throw new Error('POS returned an empty menu');

    const items = products.map((p): MenuItem => {
      const sizeM = p.variants.find((v) => v.size.toUpperCase().startsWith('M'));
      const sizeL = p.variants.find((v) => v.size.toUpperCase().startsWith('L'));
      return {
        id: Number(p.id),
        name: p.name,
        priceM: sizeL && !sizeM ? '' : fmt(sizeM?.price ?? p.base_price),
        priceL: sizeL ? fmt(sizeL.price) : undefined,
        image: p.image_url ?? fallbackImages.get(p.name.toLowerCase()) ?? '',
        description: p.description ?? '',
        category: p.category,
        noSize: p.variants.length === 0,
        drink: p.type === 'drink',
        drinksIncluded: isChristmas(p.category) && isSmoresSet(p.name) ? SET_DRINKS : undefined,
        hot: /\bhot\b/i.test(p.category),
      };
    });

    // Christmas comes first. The shop's own list wins as soon as there is one,
    // so prices and sold-out items are then controlled from the POS.
    const christmas = items.filter((i) => isChristmas(i.category));
    return [...(christmas.length ? christmas : christmasMenu), ...items.filter((i) => !isChristmas(i.category))];
  } catch (err) {
    console.error('Could not load menu from POS, using static fallback:', err);
    return fallbackMenu;
  }
}
