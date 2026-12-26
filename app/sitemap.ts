import type { MetadataRoute } from 'next';
import { SITE, VISIT } from '@/lib/shop';

const PAGES = ['/', VISIT, '/menu', '/about', '/christmas', '/campaign', '/membership', '/spin', '/songkran', '/photoshoot', '/reels', '/terms'];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((path) => ({ url: path === '/' ? SITE : SITE + path }));
}
