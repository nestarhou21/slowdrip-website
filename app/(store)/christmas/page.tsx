import type { Metadata } from 'next';
import Image from 'next/image';
import { BookingDialog } from '@/components/christmas/booking-dialog';
import { TreeBuilder } from '@/components/christmas/tree-builder';
import { LOOKS } from '@/lib/christmas-data';
import { bricolage } from '@/lib/fonts';

export const metadata: Metadata = {
  title: 'Christmas Tree Decorating in Phnom Penh | Slow Drip Cafe',
  description:
    'Decorate a little Christmas tree with Slow Drip pieces, write a wish and send it to someone. Then come and make it for real at our cafe in Chroy Chongva, Phnom Penh.',
  openGraph: {
    title: 'Make a tree for someone',
    description: 'Decorate a little Christmas tree, write a wish and send it.',
    images: [{ url: '/asset/christmas/campaign.jpg', width: 1200, height: 900 }],
  },
};

const PICKS = [
  { n: 3, label: 'big balls' },
  { n: 4, label: 'small balls' },
  { n: 3, label: 'charms' },
  { n: 1, label: 'friend' },
  { n: 1, label: 'ribbon' },
  { n: 1, label: 'postcard' },
];

const STEPS = [
  { image: 'step-look', title: 'Pick a look', text: 'Copy one of the four looks, or mix your own colours.' },
  { image: 'step-tray', title: 'Fill a tray', text: '3 big balls, 4 small balls, 3 charms and 1 friend.' },
  { image: 'step-pot', title: 'Dress the pot', text: 'Burlap or white wrap, then a ribbon. We will help you tie the bow.' },
  { image: 'step-decorate', title: 'Decorate', text: 'Big balls low, small ones high, friend at the front.' },
  { image: 'step-postcard', title: 'Write a postcard', text: 'A wish for someone. Tie it to the tree, or pin it on our wish wall.' },
  { image: 'step-photo', title: 'Take the photo', text: 'Snap it at the velvet display, then carry it home or give it away.' },
];

const TIPS = [
  { title: 'One colour family', text: 'One main colour, plus gold or silver for shine.' },
  { title: 'Big low, small high', text: 'Heavy balls near the pot, small ones near the tip.' },
  { title: 'One star friend', text: 'A single toy at the front, low and in the middle.' },
  { title: 'Let the green show', text: 'About 11 pieces is enough for one small tree.' },
  { title: 'Finish the pot', text: 'The wrap and bow make it look like a gift.' },
];

const H2 = `${bricolage.className} text-balance text-4xl font-bold leading-[1.02] tracking-tight md:text-6xl`;

export default function ChristmasPage() {
  return (
    <div>
      <TreeBuilder />
      <BookingDialog />

      {/* Looks */}
      <section className="w-full bg-white py-20 text-[#54102a] md:py-28">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className={H2}>Four looks to copy</h2>
          <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-[#5d4a4f]">
            Match one exactly or mix the colours. Tap a look to put it on your tree.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4">
            {LOOKS.map((l) => (
              <a key={l.id} href={`#look=${l.id}`} className="group flex flex-col rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8a1230]">
                <Image
                  src={l.image}
                  alt={`${l.name} tree`}
                  width={760}
                  height={1120}
                  sizes="(max-width: 1024px) 45vw, 270px"
                  className="w-full origin-bottom transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none"
                />
                <h3 className={`${bricolage.className} mt-3 text-xl font-bold md:text-2xl`}>{l.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5d4a4f]">{l.desc}</p>
                <p className="mt-2 text-sm leading-relaxed text-[#5d4a4f]">Friend: {l.friend.toLowerCase()}.<br />Pot: {l.pot.toLowerCase()}.</p>
                <span className="mt-4 text-sm font-semibold text-[#8a1230] underline decoration-[#8a1230]/30 underline-offset-4 group-hover:decoration-[#8a1230]">
                  Start with this look
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* The table */}
      <section className="w-full overflow-hidden bg-[#54102a] pt-20 text-white md:pt-28">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
          <div>
            <h2 className={H2}>Then make it for real</h2>
            <p className="mt-5 max-w-[42ch] text-base leading-relaxed text-[#f6dbe2] md:text-lg">
              Come to Slow Drip in Chroy Chongva and decorate a small potted tree with your own hands. The pieces on
              your screen are the ones we have at the shop. There are only a few of some, so if yours has gone, we will
              help you find the closest match.
            </p>
            <a
              href="#book"
              className="mt-7 inline-block rounded-full bg-white px-8 py-4 text-base font-semibold text-[#54102a] transition-colors hover:bg-[#f6dbe2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Book a table
            </a>
            <p className="mt-3 text-sm text-[#f6dbe2]">Or just walk in, any day from 7:00 AM to 8:00 PM.</p>
          </div>
          <ul className="grid grid-cols-2 gap-x-8 sm:grid-cols-3 lg:grid-cols-2">
            {PICKS.map(({ n, label }) => (
              <li key={label} className="flex items-baseline gap-4 border-t border-white/25 py-3">
                <span className={`${bricolage.className} w-9 text-5xl font-bold tabular-nums`}>{n}</span>
                <span className="text-lg font-medium">{label}</span>
              </li>
            ))}
          </ul>
        </div>
        <Image
          src="/asset/christmas/picking-table.webp"
          alt="The picking table: four finished trees, each behind bowls of balls and a tray of charms in its own colour"
          width={2992}
          height={1200}
          sizes="(max-width: 768px) 200vw, 100vw"
          className="mx-auto mt-14 w-[200%] max-w-none -translate-x-[2%] md:w-full md:max-w-[1500px] md:translate-x-0"
        />
      </section>

      {/* Steps */}
      <section className="w-full bg-[#1d3d2d] py-20 text-white md:py-28">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className={H2}>How it goes at the shop</h2>
          <ol className="mt-12 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map(({ image, title, text }, i) => (
              <li key={title}>
                <Image src={`/asset/christmas/${image}.webp`} alt="" width={1040} height={720} sizes="(max-width: 640px) 90vw, 360px" className="w-full" />
                <h3 className={`${bricolage.className} mt-3 text-2xl font-bold`}>{i + 1}. {title}</h3>
                <p className="mt-2 text-base leading-relaxed text-[#d5e6da]">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Tips + visit */}
      <section className="w-full bg-white py-20 text-[#54102a] md:py-28">
        <div className="mx-auto grid max-w-6xl gap-16 px-6 lg:grid-cols-[1.2fr_1fr] lg:gap-24">
          <div>
            <h2 className={H2}>What a good tree looks like</h2>
            <dl className="mt-8">
              {TIPS.map(({ title, text }) => (
                <div key={title} className="grid gap-1 border-t border-[#54102a]/20 py-4 sm:grid-cols-[13rem_1fr] sm:gap-6">
                  <dt className="text-lg font-semibold">{title}</dt>
                  <dd className="text-base leading-relaxed text-[#5d4a4f]">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="self-start rounded-3xl bg-[#f6dbe2] p-8 md:p-10">
            <h2 className={`${bricolage.className} text-3xl font-bold leading-tight`}>Your visit</h2>
            <p className="mt-4 text-base leading-relaxed">
              Order a drink, sit at a round table and take your time. A small tree takes about 45 minutes, but there
              is no deadline. If you need longer, leave it with us. We will keep it for you, and you can come back any
              day to finish it.
            </p>
            <p className="mt-4 text-base leading-relaxed">
              When it is done, we will take your photo at the big lit tree and pack yours to carry home.
            </p>
            <p className="mt-4 text-base leading-relaxed">
              Send a booking and our team will contact you to confirm, or just walk in.
            </p>
            <p className="mt-6 text-base leading-relaxed">
              #188, St. Keo Chenda, Sangkat Chroy Chongva, Phnom Penh<br />
              Every day, 7:00 AM to 8:00 PM
            </p>
            <div className="mt-8 flex flex-col gap-2.5">
              <a
                href="#book"
                className="rounded-full bg-[#8a1230] px-6 py-3.5 text-center text-sm font-semibold text-white transition-colors hover:bg-[#6d0d25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a1230]"
              >
                Book a table
              </a>
              <a
                href="https://t.me/+85598653599"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-[#54102a]/30 px-6 py-3.5 text-center text-sm font-semibold transition-colors hover:border-[#54102a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a1230]"
              >
                Ask us on Telegram
              </a>
              <a
                href="https://maps.app.goo.gl/UVNvhRhpQ3GGYuws8"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-[#54102a]/30 px-6 py-3.5 text-center text-sm font-semibold transition-colors hover:border-[#54102a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a1230]"
              >
                Get directions
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
