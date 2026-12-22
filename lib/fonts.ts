import { Noto_Sans_Khmer } from 'next/font/google';
import localFont from 'next/font/local';

export const notoKhmer = Noto_Sans_Khmer({
  subsets: ['khmer'],
  weight: ['400', '600', '700'],
});

/**
 * Christmas campaign headings: same face as the printed table poster and cards.
 * Bricolage Grotesque (SIL Open Font License), kept here so a hiccup at Google
 * Fonts cannot stop a deploy.
 */
export const bricolage = localFont({
  src: '../app/fonts/bricolage-grotesque-latin.woff2',
  weight: '200 800',
  display: 'swap',
});
