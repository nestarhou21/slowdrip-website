import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/shop';

/** Everyone may read the site, AI assistants included. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/t/'] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
