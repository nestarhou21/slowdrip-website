import { CartProvider } from '@/contexts/cart-context';
import { CartBar } from '@/components/store/cart-bar';
import { CartDrawer } from '@/components/store/cart-drawer';
import { Header } from '@/components/store/header';
import { TableBar } from '@/components/store/table-bar';
import { Footer } from '@/components/store/footer';

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <Header />
      <TableBar />
      <main className="w-full">{children}</main>
      <Footer />
      <CartBar />
      <CartDrawer />
    </CartProvider>
  );
}
