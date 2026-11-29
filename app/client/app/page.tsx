'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, BadgePercent, Package, Truck } from 'lucide-react';
import HeroSlider from '@/components/HeroSlider';
import ProductCard from '@/components/ProductCard';
import RecentlyViewed from '@/components/RecentlyViewed';
import { Loading, SectionHeader } from '@/components/ui';
import { apiGet } from '@/lib/api';
import type { Category, Product } from '@/lib/types';

interface HomeData {
  featured: Product[];
  latest: Product[];
  bestSelling: Product[];
  trending: Product[];
  categories: Category[];
  brands: { id: string; name: string; logo: string | null }[];
}

export default function HomePage() {
  const [data, setData] = useState<HomeData | null>(null);

  useEffect(() => {
    apiGet<HomeData>('/catalog/products/home')
      .then((response) => setData(response.data))
      .catch(() => setData({ featured: [], latest: [], bestSelling: [], trending: [], categories: [], brands: [] }));
  }, []);

  if (!data) return <Loading label="Loading the store..." />;

  return (
    <div className="space-y-14">
      <HeroSlider />

      <section>
        <SectionHeader title="Shop by category" subtitle="Find your corner of the store" href="/products" linkText="All categories" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
          {data.categories.map((category, index) => (
            <Link
              key={category.id}
              href={`/products?category=${category.slug}`}
              className={`brutal-card flex flex-col items-center gap-2 p-5 text-center transition-transform hover:-translate-y-1 ${
                ['bg-yolk', 'bg-sky', 'bg-mint', 'bg-lilac', 'bg-punch text-white'][index % 5]
              }`}
            >
              <span className="text-3xl">{['⚡', '👕', '🛋️', '🧴', '🏃'][index % 5]}</span>
              <span className="text-sm font-black uppercase">{category.name}</span>
              <span className="text-xs font-bold opacity-70">{category.productCount ?? 0} products</span>
            </Link>
          ))}
        </div>
      </section>

      <ProductSection title="Featured products" subtitle="Hand-picked favourites" products={data.featured} href="/products?featured=true" />

      <section className="grid gap-4 md:grid-cols-3">
        <PromoCard icon={<Truck size={28} />} title="Free delivery" text="On orders over Rs. 1,500" color="bg-yolk" />
        <PromoCard icon={<BadgePercent size={28} />} title="WELCOME10" text="10% off your first order" color="bg-punch text-white" />
        <PromoCard icon={<Package size={28} />} title="Cash on delivery" text="Pay when it arrives" color="bg-mint" />
      </section>

      <ProductSection title="Latest products" subtitle="Fresh off the shelf" products={data.latest} href="/products?sort=newest" />
      <ProductSection title="Best selling" subtitle="What everyone is grabbing" products={data.bestSelling} href="/products?sort=popularity" />
      <ProductSection title="Trending now" subtitle="Popular right now" products={data.trending} href="/products?sort=rating" />

      <section>
        <SectionHeader title="Brands we carry" subtitle="Good company" />
        <div className="flex flex-wrap gap-3">
          {data.brands.map((brand) => (
            <Link
              key={brand.id}
              href={`/products?brand=${encodeURIComponent(brand.name)}`}
              className="brutal-card px-5 py-3 text-sm font-black uppercase hover:bg-yolk"
            >
              {brand.logo ? <img src={brand.logo} alt={brand.name} className="h-8 object-contain" /> : brand.name}
            </Link>
          ))}
        </div>
      </section>

      <RecentlyViewed />
    </div>
  );
}

function ProductSection({
  title,
  subtitle,
  products,
  href,
}: {
  title: string;
  subtitle: string;
  products: Product[];
  href: string;
}) {
  return (
    <section>
      <SectionHeader title={title} subtitle={subtitle} href={href} />
      {products.length ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products.slice(0, 8).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <p className="brutal-card p-6 text-sm font-bold text-gray-500">Nothing here yet — check back soon.</p>
      )}
    </section>
  );
}

function PromoCard({
  icon,
  title,
  text,
  color,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  color: string;
}) {
  return (
    <div className={`flex items-center gap-4 border-[3px] border-ink p-5 shadow-brutal ${color}`}>
      {icon}
      <div>
        <h3 className="font-black uppercase">{title}</h3>
        <p className="text-sm font-semibold opacity-80">{text}</p>
      </div>
      <ArrowRight className="ml-auto" size={20} />
    </div>
  );
}
