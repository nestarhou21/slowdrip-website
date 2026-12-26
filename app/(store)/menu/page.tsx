import { Menu } from '@/components/store/menu';
import { JsonLd } from '@/components/json-ld';
import { menuData } from '@/lib/structured-data';
import { getMenuItems } from '@/lib/menu-api';

export const metadata = {
  title: 'Menu and Prices | Slow Drip Cafe, Phnom Penh',
  description: 'Every coffee, matcha and tea at Slow Drip in Chroy Chongva, Phnom Penh, with prices. Order from your table and we bring it to you.',
};

export default async function MenuPage() {
  const items = await getMenuItems();
  const categories = Array.from(new Set(items.map(i => i.category)));

  return (
    <section id="menu" className="min-h-screen bg-[#FAF9F6]">
      <JsonLd data={menuData(items)} />
      {/* Page header */}
      <div className="bg-[#1A4B75] px-6 py-7 md:py-14 text-center">
        <h1 className="text-4xl md:text-7xl font-bold text-white uppercase tracking-widest">
          Our Menu
        </h1>
        <p className="mt-3 hidden sm:block text-white/60 text-xs uppercase tracking-widest">
          {items.length} items · {categories.join(' · ')}
        </p>
      </div>

      <Menu items={items} />
    </section>
  );
}
