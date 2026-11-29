'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/context/ToastContext';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const subscribe = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 400));
      toast(`Thanks! ${email} is on the list.`);
      setEmail('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <footer className="mt-16 border-t-[3px] border-ink bg-ink text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-10 w-10 place-items-center border-[3px] border-white bg-yolk text-xl font-black text-ink">N</span>
              <span className="text-xl font-black uppercase">NeoStore</span>
            </div>
            <p className="text-sm text-gray-300">A single-vendor store for bold everyday gear. Built with Express, Prisma, MySQL and Next.js.</p>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-black uppercase text-yolk">Shop</h3>
            <ul className="space-y-2 text-sm text-gray-300">
              <li><Link href="/products" className="hover:text-yolk">All products</Link></li>
              <li><Link href="/products?sort=newest" className="hover:text-yolk">New arrivals</Link></li>
              <li><Link href="/products?sort=price-asc" className="hover:text-yolk">Under budget</Link></li>
              <li><Link href="/products?featured=true" className="hover:text-yolk">Featured</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-black uppercase text-yolk">Help</h3>
            <ul className="space-y-2 text-sm text-gray-300">
              <li><Link href="/track" className="hover:text-yolk">Track your order</Link></li>
              <li><Link href="/account" className="hover:text-yolk">My account</Link></li>
              <li><Link href="/cart" className="hover:text-yolk">Cart</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-black uppercase text-yolk">Newsletter</h3>
            <p className="mb-3 text-sm text-gray-300">Get first dibs on drops and coupons.</p>
            <form onSubmit={subscribe} className="flex">
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full border-[3px] border-white bg-transparent px-3 py-2 text-sm text-white outline-none placeholder:text-gray-500"
              />
              <button disabled={busy} className="border-[3px] border-l-0 border-white bg-yolk px-3 font-black text-ink hover:bg-white">
                →
              </button>
            </form>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-2 border-t-2 border-gray-700 pt-6 text-xs text-gray-400 sm:flex-row">
          <p>© {new Date().getFullYear()} NeoStore. All rights reserved.</p>
          <p>Payments: Cash on Delivery (COD)</p>
        </div>
      </div>
    </footer>
  );
}
