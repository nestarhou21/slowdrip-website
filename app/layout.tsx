import React from "react"
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { SiteAnalytics } from '@/components/site-analytics'
import { SHOP, SITE } from '@/lib/shop'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: 'Slow Drip | Cafe in Chroy Chongva, Phnom Penh',
  description: `Coffee, matcha and tea in Chroy Chongva, Phnom Penh, with garden seating. Find us at #188 Keo Chenda Street, open every day, ${SHOP.hours}.`,
  // Every page names its own address, so /menu?table=5 and /menu count as one page
  alternates: { canonical: './' },
  openGraph: {
    siteName: 'Slow Drip',
    type: 'website',
    images: [{ url: '/asset/herosection/coffe-herosection.jpg', width: 1443, height: 833, alt: 'Coffee at Slow Drip cafe' }],
  },
  twitter: { card: 'summary_large_image' },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased`}>
        {children}
        <SiteAnalytics />
      </body>
    </html>
  )
}
