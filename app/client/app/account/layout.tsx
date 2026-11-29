'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import RequireAuth from '@/components/RequireAuth';
import { useAuth } from '@/context/AuthContext';

const links = [
  { href: '/account', label: 'Profile' },
  { href: '/account/orders', label: 'Orders' },
  { href: '/account/addresses', label: 'Addresses' },
  { href: '/account/wishlist', label: 'Wishlist' },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isAdmin } = useAuth();

  return (
    <RequireAuth>
      <div className="mb-6 border-[3px] border-ink bg-lilac p-5 shadow-brutal">
        <h1 className="text-3xl font-black uppercase">My account</h1>
        <p className="mt-1 font-bold">Hello, {user?.name}</p>
      </div>
      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <nav className="brutal-card h-fit bg-white p-2">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`block border-2 border-transparent px-3 py-2 text-sm font-black uppercase ${pathname === link.href ? 'border-ink bg-yolk' : 'hover:border-ink'}`}
            >
              {link.label}
            </Link>
          ))}
          {isAdmin && (
            <Link href="/admin" className="mt-2 block border-[3px] border-ink bg-ink px-3 py-2 text-center text-sm font-black uppercase text-white">
              Admin panel →
            </Link>
          )}
        </nav>
        <div>{children}</div>
      </div>
    </RequireAuth>
  );
}
