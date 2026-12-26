import type { Metadata } from 'next';
import { OurStory } from '@/components/store/our-story';
import { JsonLd } from '@/components/json-ld';
import { cafeData } from '@/lib/structured-data';
import { Location } from '@/components/store/location';

export const metadata: Metadata = {
  title: 'About Slow Drip | Cafe in Chroy Chongva, Phnom Penh',
  description:
    'The story behind Slow Drip, a calm cafe in Chroy Chongva, Phnom Penh. Find our address, map, opening hours and contact.',
};

export default function AboutPage() {
  return (
    <main className="pt-20">
      <JsonLd data={cafeData} />
      <OurStory />
      <Location />
    </main>
  );
}
