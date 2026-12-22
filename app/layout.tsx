import React from "react"
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { SiteAnalytics } from '@/components/site-analytics'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'Slow Drip - Cafe & Eatery',
  description: 'Premium artisanal coffee and eatery experience. Slow, deliberate, delicious.',
  generator: 'v0.app',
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
