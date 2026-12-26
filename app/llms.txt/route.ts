import { getMenuItems } from '@/lib/menu-api';
import { SHOP, SITE, VISIT } from '@/lib/shop';

export const revalidate = 3600;

/** The shop in plain text, for AI assistants (see llmstxt.org). Prices come from the live menu. */
export async function GET() {
  const items = await getMenuItems();
  const categories = [...new Set(items.map((i) => i.category))];
  const price = (i: (typeof items)[number]) =>
    i.noSize ? i.priceM || 'price at the counter' : [i.priceM && `M ${i.priceM}`, i.priceL && `L ${i.priceL}`].filter(Boolean).join(', ') || 'price at the counter';

  const text = `# ${SHOP.name}

> A cafe in Chroy Chongva, Phnom Penh, Cambodia, serving coffee, matcha and tea every day, with outdoor garden seating.

## Visit
- Address: ${SHOP.address}, Cambodia
- Area: Chroy Chongva, also written Chroy Changvar or Chroy Chongvar (ជ្រោយចង្វារ)
- Hours: every day, ${SHOP.hours}
- Phone and Telegram: ${SHOP.phone} (${SHOP.phoneIntl})
- Map: ${SHOP.map}

## Pages
- [Visit us](${SITE}${VISIT}): address, hours, prices and common questions
- [Menu](${SITE}/menu): every drink with its price
- [Christmas](${SITE}/christmas): decorate a small Christmas tree at the shop, or online for a friend
- [Loyalty card](${SITE}/membership): collect 10 stamps for a free drink
- [About](${SITE}/about): our story, map and contact

## Menu (US dollars)
${categories.map((c) => `### ${c}\n${items.filter((i) => i.category === c).map((i) => `- ${i.name}: ${price(i)}`).join('\n')}`).join('\n\n')}
`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
