'use client';

import { usePathname } from 'next/navigation';
import Header from './Header';
import Footer from './Footer';

// The admin panel renders its own full-screen layout, so the storefront chrome is skipped there.
export default function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname?.startsWith('/admin')) return <>{children}</>;

  return (
    <>
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-7xl px-4 py-8 md:px-6">{children}</main>
      <Footer />
    </>
  );
}
