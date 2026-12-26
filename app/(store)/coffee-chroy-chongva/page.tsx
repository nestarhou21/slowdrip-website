import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { getMenuItems } from '@/lib/menu-api';
import { isChristmas } from '@/lib/christmas-menu';
import { SHOP } from '@/lib/shop';
import { cafeData, menuGroups } from '@/lib/structured-data';

export const metadata: Metadata = {
  title: 'Coffee in Chroy Chongva, Phnom Penh | Slow Drip Cafe',
  description: `Slow Drip is a cafe on Keo Chenda Street in Chroy Chongva, Phnom Penh. Coffee, matcha and tea with garden seating. Open every day, ${SHOP.hours}.`,
};

const usd = (n: number) => `$${n.toFixed(2)}`;
const link = 'font-semibold underline underline-offset-4 decoration-[#1A4B75]/40 hover:decoration-[#1A4B75]';
const button = 'inline-flex min-h-12 items-center justify-center rounded-sm px-7 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A4B75]';

export default async function VisitPage() {
  // Coffee first: that is what people came to this page for
  const rank = (c: string) => [/^coffee/i, /matcha/i, /tea/i, /hot/i, /food/i].findIndex((re) => re.test(c)) + 1 || 9;
  const groups = menuGroups(await getMenuItems()).sort((a, b) => rank(a.category) - rank(b.category));
  const find = (re: RegExp) => groups.find((g) => re.test(g.category) && g.from);
  const coffee = find(/coffee/i);
  const matcha = find(/matcha/i);
  const hot = find(/hot/i);
  const christmas = groups.find((g) => isChristmas(g.category));

  // Shown on the page and given to search engines, word for word the same.
  const questions = [
    {
      q: 'Where is Slow Drip?',
      a: `We are at ${SHOP.address}. Chroy Chongva is also written Chroy Changvar, or ជ្រោយចង្វារ in Khmer.`,
    },
    { q: 'What time does Slow Drip open and close?', a: `We are open every day, Monday to Sunday, from ${SHOP.hours}.` },
    coffee && {
      q: 'How much is a coffee at Slow Drip?',
      a: `Our iced coffees cost ${usd(coffee.from)} to ${usd(coffee.to)}.${hot ? ` Hot drinks start at ${usd(hot.from)}.` : ''}`,
    },
    matcha && {
      q: 'Do you have matcha?',
      a: `Yes. There are ${matcha.count} drinks in our matcha series, from ${usd(matcha.from)} to ${usd(matcha.to)}, including ${matcha.names.slice(0, 3).join(', ')}.`,
    },
    { q: 'Can I sit outside?', a: 'Yes. We have outdoor seating in our garden.' },
    { q: 'How do I order from my table?', a: 'Scan the QR code on your table, choose your drinks and place your order. We bring it to you. You can also order at the counter.' },
    christmas && {
      q: 'What can I do at Slow Drip for Christmas?',
      a: 'You can decorate a small potted Christmas tree at our shop and take it home. Book a table on our Christmas page, or just walk in.',
    },
    { q: 'How do I contact Slow Drip?', a: `Call or message us on Telegram at ${SHOP.phone}.` },
  ].filter((x) => !!x);

  return (
    <div className="bg-white text-[#1A4B75]">
      <JsonLd data={cafeData} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: questions.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        }}
      />

      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-6 md:py-20 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16">
        <div>
          <h1 className="text-4xl font-bold leading-[1.1] tracking-tight md:text-6xl">Coffee in <span className="whitespace-nowrap">Chroy Chongva</span>, <span className="whitespace-nowrap">Phnom Penh</span></h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-gray-600 md:text-lg">
            Slow Drip is a cafe on Keo Chenda Street in Chroy Chongva. We make coffee, matcha and tea, and you can sit
            outside in the garden and take your time.
          </p>
          <dl className="mt-8 grid gap-x-8 gap-y-5 border-t border-[#1A4B75]/15 pt-6 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <dt className="text-sm text-gray-500">Address</dt>
              <dd className="mt-1 font-semibold">{SHOP.address}</dd>
            </div>
            <div>
              <dt className="text-sm text-gray-500">Open</dt>
              <dd className="mt-1 font-semibold">Every day, {SHOP.hours}</dd>
            </div>
            <div>
              <dt className="text-sm text-gray-500">Phone and Telegram</dt>
              <dd className="mt-1 font-semibold"><a href={`tel:${SHOP.phoneIntl}`} className="hover:underline underline-offset-4">{SHOP.phone}</a></dd>
            </div>
          </dl>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href={SHOP.map} target="_blank" rel="noopener noreferrer" className={`${button} bg-[#1A4B75] text-white hover:bg-[#143b5d]`}>Get directions</a>
            <Link href="/menu" className={`${button} border border-[#1A4B75] hover:bg-[#1A4B75] hover:text-white`}>See the menu</Link>
          </div>
        </div>
        <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm bg-[#EFE9DB] max-lg:max-h-[70vh]">
          <Image
            src="/asset/photoshoot_outdoor/four-drink.jpg"
            alt="Four iced drinks from Slow Drip cafe, photographed outdoors"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 520px"
            className="object-cover"
          />
        </div>
      </section>

      <section className="bg-[#FAF9F6]">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 md:py-20">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">What we serve</h2>
          <ul className="mt-8 divide-y divide-[#1A4B75]/15 border-y border-[#1A4B75]/15">
            {groups.map((g) => (
              <li key={g.category} className="grid gap-x-8 gap-y-1 py-5 md:grid-cols-[14rem_1fr_auto] md:items-baseline">
                <h3 className="text-lg font-bold">{g.category}</h3>
                <p className="text-base leading-relaxed text-gray-600">{g.names.slice(0, 5).join(', ')}{g.count > 5 && ` and ${g.count - 5} more`}</p>
                {g.from > 0 && <p className="font-semibold tabular-nums">{g.from === g.to ? usd(g.from) : `${usd(g.from)} to ${usd(g.to)}`}</p>}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-base"><Link href="/menu" className={link}>See every drink and its price</Link></p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6 md:py-20">
        <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Before you visit</h2>
        <div className="mt-8 grid gap-x-16 gap-y-9 md:grid-cols-2">
          {questions.map(({ q, a }) => (
            <div key={q}>
              <h3 className="text-lg font-bold">{q}</h3>
              <p className="mt-2 max-w-prose text-base leading-relaxed text-gray-600">{a}</p>
            </div>
          ))}
        </div>
        {christmas && <p className="mt-10 text-base"><Link href="/christmas" className={link}>Decorate a Christmas tree with us</Link></p>}
      </section>
    </div>
  );
}
