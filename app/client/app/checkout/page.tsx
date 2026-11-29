'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CheckCircle2, LockKeyhole, Tag } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { apiGet, apiPost } from '@/lib/api';
import { money } from '@/lib/format';
import type { Cart, Order } from '@/lib/types';
import { LinkButton, Loading } from '@/components/ui';

const emptyAddress = { fullName: '', phone: '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'BD' };

export default function CheckoutPage() {
  const { user } = useAuth();
  const { cart, clear, applyCoupon } = useCart();
  const { toast } = useToast();
  const [summary, setSummary] = useState<Cart | null>(null);
  const [shipping, setShipping] = useState(emptyAddress);
  const [billing, setBilling] = useState(emptyAddress);
  const [sameAsShipping, setSameAsShipping] = useState(true);
  const [email, setEmail] = useState('');
  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    apiGet<Cart>('/cart/summary')
      .then((response) => setSummary(response.data))
      .catch(() => setSummary(null));
  }, []);

  useEffect(() => {
    if (user) {
      setEmail(user.email);
      setShipping((current) => ({ ...current, fullName: current.fullName || user.name, phone: current.phone || user.phone || '' }));
    }
  }, [user]);

  const apply = async () => {
    if (!couponCode.trim()) return;
    try {
      const result = await applyCoupon(couponCode.trim());
      setSummary(result);
      toast(result.coupon ? `Coupon ${result.coupon.code} applied` : 'Coupon applied');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Invalid coupon', 'error');
    }
  };

  const placeOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await apiPost<Order>('/orders/checkout', {
        email: user ? undefined : email,
        shippingAddress: shipping,
        billingAddress: sameAsShipping ? undefined : billing,
        sameAsShipping,
        shippingMethod,
        deliveryInstructions,
        couponCode: couponCode.trim() || summary?.coupon?.code,
      });
      setOrder(response.data);
      await clear();
      toast('Order placed successfully');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not place order', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (order) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="brutal-card bg-mint p-8 text-center">
          <CheckCircle2 size={64} className="mx-auto" />
          <h1 className="mt-4 text-3xl font-black uppercase">Order confirmed!</h1>
          <p className="mt-2 font-bold">Your order number is</p>
          <p className="mt-2 text-2xl font-black">{order.number}</p>
          <p className="mt-4 text-sm">We will contact you to confirm delivery. Payment is Cash on Delivery.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <LinkButton href={`/track?number=${order.number}`} variant="primary">Track order</LinkButton>
            <LinkButton href="/products">Continue shopping</LinkButton>
          </div>
        </div>
      </div>
    );
  }

  if (!summary || !summary.items.length) {
    return (
      <div className="brutal-card p-10 text-center">
        <h1 className="text-2xl font-black uppercase">Your cart is empty</h1>
        <LinkButton href="/products" variant="primary" className="mt-5">Shop products</LinkButton>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 border-[3px] border-ink bg-yolk p-5 shadow-brutal">
        <h1 className="text-3xl font-black uppercase">Checkout</h1>
        <p className="mt-1 font-bold">{user ? `Shopping as ${user.name}` : 'Guest checkout — no account needed'}</p>
      </div>

      <form onSubmit={placeOrder} className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {!user && (
            <fieldset className="brutal-card bg-white p-5">
              <legend className="brutal-badge bg-sky">Contact</legend>
              <label className="brutal-label">Email address</label>
              <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="brutal-input" placeholder="you@example.com" />
            </fieldset>
          )}

          <fieldset className="brutal-card bg-white p-5">
            <legend className="brutal-badge bg-yolk">Shipping address</legend>
            <AddressFields value={shipping} onChange={setShipping} />
          </fieldset>

          <fieldset className="brutal-card bg-white p-5">
            <legend className="brutal-badge bg-lilac">Billing address</legend>
            <label className="mb-4 flex items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={sameAsShipping} onChange={(event) => setSameAsShipping(event.target.checked)} className="h-5 w-5 accent-[#111]" />
              Same as shipping address
            </label>
            {!sameAsShipping && <AddressFields value={billing} onChange={setBilling} />}
          </fieldset>

          <fieldset className="brutal-card bg-white p-5">
            <legend className="brutal-badge bg-mint">Delivery</legend>
            <p className="brutal-label">Shipping method</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                { value: 'standard', label: 'Standard (3–5 days)', price: 60 },
                { value: 'express', label: 'Express (1–2 days)', price: 140 },
              ] as const).map((method) => (
                <label key={method.value} className={`flex cursor-pointer items-center gap-3 border-[3px] border-ink p-3 ${shippingMethod === method.value ? 'bg-yolk' : 'bg-white'}`}>
                  <input type="radio" name="shippingMethod" checked={shippingMethod === method.value} onChange={() => setShippingMethod(method.value)} className="h-4 w-4 accent-[#111]" />
                  <span className="flex-1 text-sm font-bold">{method.label}</span>
                  <span className="text-sm font-black">{money(method.price)}</span>
                </label>
              ))}
            </div>
            <p className="brutal-label mt-4">Delivery instructions (optional)</p>
            <textarea rows={2} value={deliveryInstructions} onChange={(event) => setDeliveryInstructions(event.target.value)} className="brutal-input" placeholder="e.g. Leave with the guard" />
          </fieldset>

          <fieldset className="brutal-card bg-white p-5">
            <legend className="brutal-badge bg-punch text-white">Payment</legend>
            <div className="flex items-center gap-3 border-[3px] border-ink bg-yolk p-4">
              <LockKeyhole size={22} />
              <div>
                <p className="font-black uppercase">Cash on Delivery (COD)</p>
                <p className="text-sm font-semibold">Pay in cash when your order arrives.</p>
              </div>
            </div>
          </fieldset>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-40 lg:h-fit">
          <div className="brutal-card bg-white p-5">
            <h2 className="mb-3 font-black uppercase">Coupon</h2>
            <div className="flex gap-2">
              <input value={couponCode} onChange={(event) => setCouponCode(event.target.value)} placeholder="Code" className="brutal-input" />
              <button type="button" onClick={apply} className="brutal-btn"><Tag size={16} /></button>
            </div>
          </div>

          <div className="brutal-card bg-yolk p-5">
            <h2 className="mb-4 font-black uppercase">Order summary</h2>
            <div className="mb-4 max-h-56 space-y-2 overflow-y-auto border-b-2 border-ink pb-3">
              {summary.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-2 text-sm">
                  <span className="flex-1 truncate font-bold">{item.product.name} × {item.quantity}</span>
                  <span className="font-black">{money(item.lineTotal)}</span>
                </div>
              ))}
            </div>
            <dl className="space-y-2 text-sm font-bold">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(summary.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Discount</dt><dd>- {money(summary.discount ?? 0)}</dd></div>
              <div className="flex justify-between"><dt>Shipping</dt><dd>{(summary.shipping ?? 0) === 0 ? 'FREE' : money(summary.shipping ?? 0)}</dd></div>
              <div className="flex justify-between"><dt>Tax</dt><dd>{money(summary.tax ?? 0)}</dd></div>
            </dl>
            <div className="mt-4 flex justify-between border-t-[3px] border-ink pt-3 text-xl font-black">
              <dt>Total</dt><dd>{money(summary.total ?? summary.subtotal)}</dd>
            </div>
          </div>

          <button type="submit" disabled={busy} className="brutal-btn-primary w-full py-3 text-base">
            {busy ? 'Placing order...' : 'Place order (COD)'}
          </button>
          <p className="text-center text-xs font-bold text-gray-500">
            By placing an order you agree to our terms. <Link href="/cart" className="underline">Back to cart</Link>
          </p>
        </aside>
      </form>
    </div>
  );
}

function AddressFields({
  value,
  onChange,
}: {
  value: { fullName: string; phone: string; line1: string; line2: string; city: string; state: string; postalCode: string; country: string };
  onChange: (value: { fullName: string; phone: string; line1: string; line2: string; city: string; state: string; postalCode: string; country: string }) => void;
}) {
  const set = (key: keyof typeof value) => (event: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [key]: event.target.value });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div><label className="brutal-label">Full name</label><input required value={value.fullName} onChange={set('fullName')} className="brutal-input" /></div>
      <div><label className="brutal-label">Phone</label><input required value={value.phone} onChange={set('phone')} className="brutal-input" /></div>
      <div className="sm:col-span-2"><label className="brutal-label">Address line 1</label><input required value={value.line1} onChange={set('line1')} className="brutal-input" /></div>
      <div className="sm:col-span-2"><label className="brutal-label">Address line 2</label><input value={value.line2} onChange={set('line2')} className="brutal-input" /></div>
      <div><label className="brutal-label">City</label><input required value={value.city} onChange={set('city')} className="brutal-input" /></div>
      <div><label className="brutal-label">State / Division</label><input value={value.state} onChange={set('state')} className="brutal-input" /></div>
      <div><label className="brutal-label">Postal code</label><input required value={value.postalCode} onChange={set('postalCode')} className="brutal-input" /></div>
      <div><label className="brutal-label">Country</label><input required value={value.country} onChange={set('country')} className="brutal-input" /></div>
    </div>
  );
}
