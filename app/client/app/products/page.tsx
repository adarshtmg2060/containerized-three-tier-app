'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import { EmptyState, Loading, Pagination } from '@/components/ui';
import { apiGet } from '@/lib/api';
import { labelize } from '@/lib/format';
import type { Category, Product } from '@/lib/types';

interface FilterData {
  attributes?: { id: string; name: string; values: string[] }[];
  priceRange?: { min: number; max: number };
}

function ProductsPageInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filters, setFilters] = useState<FilterData>({});
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  const queryString = params.toString();

  useEffect(() => {
    apiGet<{ id: string; name: string }[]>('/catalog/brands').then((response) => setBrands(response.data)).catch(() => {});
    apiGet<Category[]>('/catalog/categories').then((response) => setCategories(response.data)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    apiGet<Product[]>(`/catalog/products?${queryString}`)
      .then((response) => {
        setProducts(response.data);
        setFilters(response.filters ?? {});
        setPagination({
          page: response.pagination?.page ?? 1,
          totalPages: response.pagination?.totalPages ?? 1,
          total: response.pagination?.total ?? 0,
        });
      })
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [queryString]);

  const updateParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(params.toString());
      if (!value || value === 'newest') next.delete(key);
      else next.set(key, value);
      if (key !== 'page') next.delete('page');
      router.push(`/products?${next.toString()}`);
    },
    [params, router],
  );

  const toggleAttribute = (key: string, value: string) => {
    updateParam(key, params.get(key) === value ? '' : value);
  };

  return (
    <div>
      <div className="mb-6 border-[3px] border-ink bg-yolk p-5 shadow-brutal">
        <h1 className="text-3xl font-black uppercase md:text-4xl">
          {params.get('search') ? `Results for "${params.get('search')}"` : 'All products'}
        </h1>
        <p className="mt-1 font-bold">{pagination.total} product(s) found</p>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button onClick={() => setShowFilters((value) => !value)} className="brutal-btn lg:hidden">
          <SlidersHorizontal size={16} /> Filters
        </button>
        <label className="ml-auto flex items-center gap-2 text-sm font-bold">
          Sort by
          <select
            value={params.get('sort') ?? 'newest'}
            onChange={(event) => updateParam('sort', event.target.value)}
            className="brutal-input w-auto py-2"
          >
            <option value="newest">Newest</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="popularity">Popularity</option>
            <option value="rating">Rating</option>
          </select>
        </label>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className={`${showFilters ? 'block' : 'hidden'} lg:block`}>
          <div className="brutal-card sticky top-40 max-h-[calc(100vh-11rem)] space-y-6 overflow-y-auto p-4">
            <FilterGroup title="Category">
              <button onClick={() => updateParam('category', '')} className={`block w-full text-left text-sm font-bold ${!params.get('category') ? 'bg-yolk' : ''}`}>
                All categories
              </button>
              {categories
                .filter((category) => !category.parentId)
                .map((category) => (
                  <button
                    key={category.id}
                    onClick={() => updateParam('category', category.slug)}
                    className={`block w-full text-left text-sm font-bold hover:bg-yolk ${params.get('category') === category.slug ? 'bg-yolk' : ''}`}
                  >
                    {category.name}
                  </button>
                ))}
            </FilterGroup>

            <FilterGroup title="Brand">
              <button onClick={() => updateParam('brand', '')} className={`block w-full text-left text-sm font-bold ${!params.get('brand') ? 'bg-yolk' : ''}`}>
                All brands
              </button>
              {brands.map((brand) => (
                <button
                  key={brand.id}
                  onClick={() => updateParam('brand', brand.name)}
                  className={`block w-full text-left text-sm font-bold hover:bg-yolk ${params.get('brand') === brand.name ? 'bg-yolk' : ''}`}
                >
                  {brand.name}
                </button>
              ))}
            </FilterGroup>

            <FilterGroup title="Price">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  placeholder={String(filters.priceRange?.min ?? 0)}
                  defaultValue={params.get('minPrice') ?? ''}
                  onBlur={(event) => updateParam('minPrice', event.target.value)}
                  className="brutal-input px-2 py-1.5 text-sm"
                  aria-label="Minimum price"
                />
                <span className="font-bold">–</span>
                <input
                  type="number"
                  min={0}
                  placeholder={String(filters.priceRange?.max ?? 5000)}
                  defaultValue={params.get('maxPrice') ?? ''}
                  onBlur={(event) => updateParam('maxPrice', event.target.value)}
                  className="brutal-input px-2 py-1.5 text-sm"
                  aria-label="Maximum price"
                />
              </div>
            </FilterGroup>

            {filters.attributes?.map((attribute) => (
              <FilterGroup key={attribute.id} title={attribute.name}>
                <div className="flex flex-wrap gap-2">
                  {attribute.values.map((value) => {
                    const key = attribute.name.toLowerCase() === 'color' ? 'color' : attribute.name.toLowerCase() === 'size' ? 'size' : 'attribute';
                    const selected = key === 'attribute' ? params.get('attribute') === `${attribute.name}:${value}` : params.get(key) === value;
                    return (
                      <button
                        key={value}
                        onClick={() => toggleAttribute(key, key === 'attribute' ? `${attribute.name}:${value}` : value)}
                        className={`border-2 border-ink px-2 py-1 text-xs font-bold ${selected ? 'bg-ink text-white' : 'bg-white'}`}
                      >
                        {value}
                      </button>
                    );
                  })}
                </div>
              </FilterGroup>
            ))}
          </div>
        </aside>

        <div>
          {loading ? (
            <Loading label="Finding products..." />
          ) : products.length ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No products found"
              description="Try changing or clearing your filters."
              action={
                <Link href="/products" className="brutal-btn-primary mt-2">
                  Clear filters
                </Link>
              }
            />
          )}

          <Pagination page={pagination.page} totalPages={pagination.totalPages} onPage={(page) => updateParam('page', String(page))} />
        </div>
      </div>

      {[...params.keys()].length > 0 && (
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <span className="text-xs font-black uppercase">Active filters:</span>
          {[...params.entries()].map(([key, value]) => (
            <button key={key} onClick={() => updateParam(key, '')} className="brutal-badge bg-white">
              {labelize(key)}: {value} <X size={12} className="ml-1 inline" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 border-b-2 border-ink pb-1 text-sm font-black uppercase">{title}</h3>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<Loading label="Loading products..." />}>
      <ProductsPageInner />
    </Suspense>
  );
}
