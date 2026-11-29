'use client';

import { useEffect, useState } from 'react';
import ProductCard from './ProductCard';
import { SectionHeader } from './ui';
import type { Product } from '@/lib/types';

const KEY = 'neostore_recent';

export function pushRecentlyViewed(product: Product) {
  if (typeof window === 'undefined') return;
  try {
    const stored = JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as Product[];
    const next = [product, ...stored.filter((item) => item.id !== product.id)].slice(0, 8);
    window.localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event('neostore:recent'));
  } catch {
    window.localStorage.setItem(KEY, JSON.stringify([product]));
  }
}

export default function RecentlyViewed() {
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    const load = () => {
      try {
        setProducts(JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as Product[]);
      } catch {
        setProducts([]);
      }
    };
    load();
    window.addEventListener('neostore:recent', load);
    return () => window.removeEventListener('neostore:recent', load);
  }, []);

  if (!products.length) return null;

  return (
    <section>
      <SectionHeader title="Recently viewed" subtitle="Pick up where you left off" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {products.slice(0, 4).map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
