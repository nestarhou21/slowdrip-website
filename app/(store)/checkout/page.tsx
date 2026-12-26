import { CheckoutFlow } from '@/components/store/checkout-flow';

export const metadata = {
  title: 'Checkout · Slow Drip Cafe & Eatery',
  robots: { index: false },
};

export default function CheckoutPage() {
  return <CheckoutFlow />;
}
