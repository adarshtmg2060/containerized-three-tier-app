'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Minus, Plus, Tag, Trash2 } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { money } from '@/lib/format';
import type { Cart } from '@/lib/types';
import { EmptyState, LinkButton, Loading } from '@/components/ui';

export default function CartPage() {
  const { cart, loading, update, remove, applyCoupon } = useCart();
  const { toast } = useToast();
  const [code, setCode] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);

  if (loading) return <Loading label="Loading cart..." />;

  if (!cart || !cart.items.length) {
    return (
      <EmptyState
        title="Your cart is empty"
        description="Looks like you haven't added anything yet. Go find something bold."
        action={<LinkButton href="/products" variant="primary" className="mt-2">Start shopping</LinkButton>}
      />
    );
  }

  const apply = async () => {
    if (!code.trim()) return;
    setCouponBusy(true);
    try {
      const result = await applyCoupon(code.trim());
      toast(result.coupon ? `Coupon ${result.coupon.code} applied` : 'Coupon preview updated', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not apply coupon', 'error');
    } finally {
      setCouponBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-6 border-[3px] border-ink bg-yolk p-5 shadow-brutal">
        <h1 className="text-3xl font-black uppercase">Your cart</h1>
        <p className="mt-1 font-bold">{cart.itemCount} item(s)</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {cart.items.map((item) => (
            <div key={item.id} className="brutal-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
              <Link href={`/products/${item.product.slug}`} className="h-24 w-24 shrink-0 border-[3px] border-ink bg-gray-100">
                {item.product.image && <img src={item.product.image} alt={item.product.name} className="h-full w-full object-cover" />}
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/products/${item.product.slug}`} className="font-black hover:underline">{item.product.name}</Link>
                <p className="text-xs font-bold uppercase text-gray-500">{item.variant.sku}</p>
                <p className="mt-1 text-sm">
                  {item.variant.attributes.map((attribute) => `${attribute.attribute}: ${attribute.value}`).join(' • ') || 'Standard'}
                </p>
                {!item.inStock && <p className="mt-1 text-xs font-black text-punch">Not enough stock</p>}
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center border-[3px] border-ink">
                  <button onClick={() => update(item.id, item.quantity - 1)} disabled={item.quantity <= 1} className="px-2 py-1"><Minus size={14} /></button>
                  <span className="w-8 text-center font-black">{item.quantity}</span>
                  <button onClick={() => update(item.id, item.quantity + 1)} disabled={item.quantity >= item.variant.stock} className="px-2 py-1"><Plus size={14} /></button>
                </div>
                <span className="w-24 text-right font-black">{money(item.lineTotal)}</span>
                <button onClick={() => remove(item.id)} aria-label="Remove item" className="border-[3px] border-ink bg-white p-1.5 hover:bg-punch hover:text-white">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <aside className="h-fit space-y-4 lg:sticky lg:top-40">
          <div className="brutal-card bg-white p-5">
            <h2 className="mb-4 font-black uppercase">Coupon</h2>
            <div className="flex gap-2">
              <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="Enter code" className="brutal-input" />
              <button onClick={apply} disabled={couponBusy} className="brutal-btn"><Tag size={16} /></button>
            </div>
            {cart.coupon && <p className="mt-3 text-sm font-bold text-mint">Applied: {cart.coupon.code}</p>}
            <p className="mt-2 text-xs text-gray-500">Try WELCOME10, SAVE100 or FREESHIP</p>
          </div>

          <Summary cart={cart} />

          <LinkButton href="/checkout" variant="primary" className="w-full py-3">
            Proceed to checkout
          </LinkButton>
          <Link href="/products" className="block text-center text-sm font-bold underline">Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}

function Summary({ cart }: { cart: Cart }) {
  const subtotal = cart.subtotal;
  const discount = cart.discount ?? 0;
  const shipping = cart.shipping ?? (subtotal >= 1500 ? 0 : 60);
  const tax = cart.tax ?? Math.max(0, subtotal - discount) * 0.05;
  const total = cart.total ?? Math.max(0, subtotal - discount) + shipping + tax;

  return (
    <div className="brutal-card bg-yolk p-5">
      <h2 className="mb-4 font-black uppercase">Order summary</h2>
      <dl className="space-y-2 text-sm font-bold">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
        <div className="flex justify-between"><dt>Discount</dt><dd>- {money(discount)}</dd></div>
        <div className="flex justify-between"><dt>Shipping</dt><dd>{shipping === 0 ? 'FREE' : money(shipping)}</dd></div>
        <div className="flex justify-between"><dt>Tax (5%)</dt><dd>{money(tax)}</dd></div>
      </dl>
      <div className="mt-4 flex justify-between border-t-[3px] border-ink pt-3 text-lg font-black">
        <dt>Total</dt><dd>{money(total)}</dd>
      </div>
    </div>
  );
}
