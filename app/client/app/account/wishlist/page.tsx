'use client';

import { useEffect, useState } from 'react';
import ProductCard from '@/components/ProductCard';
import { EmptyState, LinkButton, Loading } from '@/components/ui';
import { apiGet } from '@/lib/api';
import type { Product } from '@/lib/types';

export default function WishlistPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet<Product[]>('/account/wishlist', true)
      .then((response) => setProducts(response.data))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading label="Loading wishlist..." />;
  if (!products.length) {
    return <EmptyState title="Your wishlist is empty" description="Tap the heart on any product to save it here." action={<LinkButton href="/products" variant="primary" className="mt-2">Browse products</LinkButton>} />;
  }

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => <ProductCard key={product.id} product={product} />)}
    </div>
  );
}
