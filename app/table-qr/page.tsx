import type { Metadata } from 'next';
import { TableCards } from '@/components/table-cards';

export const metadata: Metadata = {
  title: 'Table QR cards · Slow Drip',
  robots: { index: false, follow: false },
};

export default function TableQrPage() {
  return <TableCards />;
}
