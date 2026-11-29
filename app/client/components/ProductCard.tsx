'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { apiDelete, apiPost } from '@/lib/api';
import type { Product } from '@/lib/types';
import { Price } from './ui';

export default function ProductCard({ product }: { product: Product }) {
  const { add } = useCart();
  const { user } = useAuth();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [wished, setWished] = useState(false);

  const addToCart = async () => {
    if (!product.variants.length) return toast('No variants available', 'error');
    setBusy(true);
    try {
      await add(product.variants[0].id);
      toast(`${product.name} added to cart`);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not add to cart', 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleWishlist = async () => {
    if (!user) return toast('Login to save wishlist items', 'info');
    try {
      if (wished) {
        await apiDelete(`/account/wishlist/${product.id}`, true);
        setWished(false);
        toast('Removed from wishlist');
      } else {
        await apiPost('/account/wishlist', { productId: product.id }, true);
        setWished(true);
        toast('Added to wishlist');
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Wishlist update failed', 'error');
    }
  };

  return (
    <article className="group brutal-card flex flex-col overflow-hidden transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-brutal-lg">
      <Link href={`/products/${product.slug}`} className="relative block aspect-square overflow-hidden border-b-[3px] border-ink bg-gray-100">
        {product.image ? (
          <img src={product.image} alt={product.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <div className="grid h-full place-items-center text-4xl">📦</div>
        )}
        {product.discountPercent > 0 && (
          <span className="absolute left-3 top-3 brutal-badge bg-punch text-white">-{product.discountPercent}%</span>
        )}
        {product.stock === 0 && (
          <span className="absolute bottom-3 left-3 brutal-badge bg-ink text-white">Out of stock</span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-black uppercase tracking-wider text-gray-500">
            {product.brand?.name ?? product.category?.name ?? 'NeoStore'}
          </span>
          <span className="flex items-center gap-1 text-xs font-bold">
            <Star size={13} className="fill-yolk text-ink" /> {product.rating.toFixed(1)}
          </span>
        </div>

        <Link href={`/products/${product.slug}`} className="line-clamp-2 min-h-[42px] font-black leading-tight hover:underline">
          {product.name}
        </Link>

        <div className="mt-3 flex-1">
          <Price price={product.price} compareAt={product.compareAtPrice} />
        </div>

        <div className="mt-4 flex gap-2">
          <button
            onClick={addToCart}
            disabled={busy || product.stock === 0}
            className="brutal-btn-primary flex-1 text-xs"
          >
            <ShoppingBag size={16} /> {busy ? 'Adding...' : 'Add to cart'}
          </button>
          <button
            onClick={toggleWishlist}
            aria-label="Add to wishlist"
            className={`grid h-[42px] w-[42px] place-items-center border-[3px] border-ink shadow-brutal-sm ${wished ? 'bg-punch text-white' : 'bg-white'}`}
          >
            <Heart size={18} className={wished ? 'fill-white' : ''} />
          </button>
        </div>
      </div>
    </article>
  );
}
