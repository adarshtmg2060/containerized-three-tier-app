'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, Search, ShoppingCart, UserRound, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';

const links = [
  { href: '/', label: 'Home' },
  { href: '/products', label: 'Shop' },
  { href: '/products?sort=price-asc', label: 'Deals' },
  { href: '/track', label: 'Track Order' },
];

export default function Header() {
  const router = useRouter();
  const { user, logout, isAdmin } = useAuth();
  const { cart } = useCart();
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [user]);

  const search = (event: React.FormEvent) => {
    event.preventDefault();
    router.push(query.trim() ? `/products?search=${encodeURIComponent(query.trim())}` : '/products');
  };

  return (
    <header className="sticky top-0 z-50 border-b-[3px] border-ink bg-paper">
      <div className="overflow-hidden border-b-[3px] border-ink bg-ink text-white">
        <div className="flex w-max animate-marquee gap-10 py-1.5 text-xs font-black uppercase tracking-widest">
          {Array.from({ length: 2 }).map((_, group) => (
            <span key={group} className="flex gap-10">
              <span>Free delivery over Rs. 1,500</span>
              <span className="text-yolk">Use WELCOME10 for 10% off</span>
              <span>Cash on Delivery available</span>
              <span className="text-yolk">Bold designs. Honest prices.</span>
            </span>
          ))}
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 md:px-6">
        <button className="lg:hidden" onClick={() => setMenuOpen((value) => !value)} aria-label="Toggle menu">
          {menuOpen ? <X size={26} /> : <Menu size={26} />}
        </button>

        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="grid h-10 w-10 place-items-center border-[3px] border-ink bg-yolk text-xl font-black shadow-brutal-sm">N</span>
          <span className="hidden text-xl font-black uppercase sm:block">NeoStore</span>
        </Link>

        <form onSubmit={search} className="ml-auto hidden max-w-md flex-1 md:flex">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search products..."
            className="brutal-input rounded-none border-r-0"
            aria-label="Search products"
          />
          <button className="grid w-12 shrink-0 place-items-center border-[3px] border-ink bg-ink text-white" aria-label="Submit search">
            <Search size={20} />
          </button>
        </form>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <div className="relative" onMouseLeave={() => setAccountOpen(false)}>
            <button
              onClick={() => setAccountOpen((value) => !value)}
              className="flex items-center gap-2 border-[3px] border-ink bg-white px-3 py-2 text-sm font-bold shadow-brutal-sm hover:bg-sky"
            >
              <UserRound size={18} />
              <span className="hidden sm:inline">{user ? user.name.split(' ')[0] : 'Account'}</span>
            </button>
            {accountOpen && (
              <div className="absolute right-0 top-full z-50 w-56 border-[3px] border-ink bg-white p-2 shadow-brutal">
                {user ? (
                  <>
                    <MenuLink href="/account" label="My Account" />
                    <MenuLink href="/account/orders" label="My Orders" />
                    <MenuLink href="/account/wishlist" label="Wishlist" />
                    <MenuLink href="/account/addresses" label="Addresses" />
                    {isAdmin && <MenuLink href="/admin" label="Admin Panel" />}
                    <button
                      onClick={() => {
                        logout();
                        toast('Logged out');
                        router.push('/');
                      }}
                      className="block w-full border-t-2 border-ink px-3 py-2 text-left text-sm font-bold hover:bg-punch hover:text-white"
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <MenuLink href="/login" label="Login" />
                    <MenuLink href="/register" label="Create account" />
                  </>
                )}
              </div>
            )}
          </div>

          <Link href="/cart" className="relative flex items-center gap-2 border-[3px] border-ink bg-yolk px-3 py-2 text-sm font-bold shadow-brutal-sm hover:-translate-y-0.5">
            <ShoppingCart size={18} />
            <span className="hidden sm:inline">Cart</span>
            {cart && cart.itemCount > 0 && (
              <span className="grid h-6 min-w-6 place-items-center rounded-full border-2 border-ink bg-punch px-1 text-xs font-black text-white">
                {cart.itemCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      <form onSubmit={search} className="flex gap-2 px-4 pb-3 md:hidden">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search products..."
          className="brutal-input"
          aria-label="Search products"
        />
        <button className="grid w-12 shrink-0 place-items-center border-[3px] border-ink bg-ink text-white" aria-label="Submit search">
          <Search size={20} />
        </button>
      </form>

      <nav className={`border-t-[3px] border-ink bg-white ${menuOpen ? 'block' : 'hidden'} lg:block`}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-1 px-4 py-2 md:px-6">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="border-2 border-transparent px-3 py-1.5 text-sm font-black uppercase hover:border-ink hover:bg-yolk">
              {link.label}
            </Link>
          ))}
          <span className="ml-auto hidden text-xs font-bold uppercase text-gray-500 lg:block">
            {isAdmin ? 'Admin access enabled' : 'Single vendor • COD payments'}
          </span>
        </div>
      </nav>
    </header>
  );
}

function MenuLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="block px-3 py-2 text-sm font-bold hover:bg-yolk">
      {label}
    </Link>
  );
}
