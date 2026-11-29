'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  ShoppingBag,
  Store,
  Tags,
  TicketPercent,
  Users,
  X,
} from 'lucide-react';
import RequireAuth from '@/components/RequireAuth';
import { useAuth } from '@/context/AuthContext';

const links = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/products', label: 'Products', icon: Package },
  { href: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/admin/categories', label: 'Categories & brands', icon: Tags },
  { href: '/admin/coupons', label: 'Coupons', icon: TicketPercent },
  { href: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { href: '/admin/reviews', label: 'Reviews', icon: MessageSquareText },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
];

const isActive = (pathname: string, href: string) =>
  href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [pathname]);

  const current = links.find((link) => isActive(pathname, link.href));

  const signOut = () => {
    logout();
    router.push('/login');
  };

  const nav = (
    <nav className="flex h-full flex-col">
      <Link href="/admin" className="block border-b-[3px] border-yolk px-5 py-5">
        <span className="text-2xl font-black uppercase tracking-tight">NeoStore</span>
        <span className="mt-1 block text-xs font-black uppercase tracking-widest text-yolk">Admin panel</span>
      </Link>
      <div className="flex-1 space-y-1 overflow-y-auto p-3">
        {links.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-3 border-2 px-3 py-2.5 text-sm font-black uppercase ${
              isActive(pathname, href) ? 'border-yolk bg-yolk text-ink' : 'border-transparent hover:border-yolk'
            }`}
          >
            <Icon size={18} />
            {label}
          </Link>
        ))}
      </div>
      <div className="space-y-1 border-t-[3px] border-yolk p-3">
        <Link href="/" className="flex items-center gap-3 px-3 py-2 text-sm font-bold hover:text-yolk">
          <Store size={18} /> Back to store
        </Link>
        <button onClick={signOut} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm font-bold hover:text-yolk">
          <LogOut size={18} /> Log out
        </button>
      </div>
    </nav>
  );

  return (
    <RequireAuth admin>
      <div className="min-h-screen lg:pl-64">
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r-[3px] border-ink bg-ink text-white lg:block">{nav}</aside>

        {menuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-ink/60" onClick={() => setMenuOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-64 border-r-[3px] border-ink bg-ink text-white">
              <button onClick={() => setMenuOpen(false)} className="absolute right-3 top-5" aria-label="Close menu">
                <X size={22} />
              </button>
              {nav}
            </aside>
          </div>
        )}

        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b-[3px] border-ink bg-paper px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setMenuOpen(true)} className="brutal-btn p-2 lg:hidden" aria-label="Open menu">
              <Menu size={18} />
            </button>
            <h1 className="text-lg font-black uppercase md:text-xl">{current?.label ?? 'Admin'}</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-black">{user?.name}</p>
              <p className="text-xs font-semibold text-gray-600">{user?.email}</p>
            </div>
            <span className="brutal-badge bg-yolk">Admin</span>
          </div>
        </header>

        <main className="mx-auto max-w-7xl p-4 md:p-6">{children}</main>
      </div>
    </RequireAuth>
  );
}
