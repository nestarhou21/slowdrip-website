'use client';

import { Analytics } from '@vercel/analytics/next';

/**
 * Christmas gift links carry someone's private wish after the #.
 * Drop that part so page addresses never reach analytics with it.
 */
export function SiteAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: event.url.split('#')[0] })} />;
}
