'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { apiDelete, apiGet, apiPatch } from '@/lib/api';
import { money } from '@/lib/format';
import type { Product } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import { EmptyState, LinkButton, Loading, Pagination, StatusBadge } from '@/components/ui';

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const load = () => {
    setLoading(true);
    apiGet<Product[]>(`/admin/products?page=${page}&limit=20`, true)
      .then((response) => {
        setProducts(response.data);
        setTotalPages(response.pagination?.totalPages ?? 1);
      })
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  };
  useEffect(load, [page]);

  const toggle = async (id: string, field: 'status' | 'featured') => {
    try {
      await apiPatch(`/admin/products/${id}/toggle`, { field }, true);
      toast('Product updated');
      load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Update failed', 'error');
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this product?')) return;
    try {
      const response = await apiDelete(`/admin/products/${id}`, true);
      toast(response.message ?? 'Product deleted');
      load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Delete failed', 'error');
    }
  };

  if (loading) return <Loading label="Loading products..." />;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-[3px] border-ink bg-yolk p-5 shadow-brutal">
        <div>
          <h2 className="text-2xl font-black uppercase">Products</h2>
          <p className="text-sm font-bold">Add, edit and manage your catalogue</p>
        </div>
        <LinkButton href="/admin/products/new" variant="primary"><Plus size={16} /> New product</LinkButton>
      </div>

      {products.length ? (
        <div className="brutal-card overflow-x-auto bg-white">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b-[3px] border-ink">
              <tr className="text-left">
                <th className="p-3">Product</th><th className="p-3">SKU</th><th className="p-3">Price</th><th className="p-3">Stock</th>
                <th className="p-3">Status</th><th className="p-3">Featured</th><th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className="border-b border-gray-200">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      {product.image && <img src={product.image} alt="" className="h-10 w-10 border-2 border-ink object-cover" />}
                      <div><Link href={`/products/${product.slug}`} className="font-black hover:underline">{product.name}</Link><p className="text-xs text-gray-500">{product.category?.name ?? '—'}</p></div>
                    </div>
                  </td>
                  <td className="p-3 font-bold">{product.variants[0]?.sku ?? '—'}</td>
                  <td className="p-3 font-black">{money(product.price)}</td>
                  <td className="p-3 font-bold">{product.stock}</td>
                  <td className="p-3"><button onClick={() => toggle(product.id, 'status')}><StatusBadge status={product.status ?? 'ACTIVE'} /></button></td>
                  <td className="p-3"><button onClick={() => toggle(product.id, 'featured')} className={`brutal-badge ${product.featured ? 'bg-yolk' : 'bg-gray-200'}`}>{product.featured ? 'Yes' : 'No'}</button></td>
                  <td className="p-3">
                    <div className="flex gap-2">
                      <Link href={`/admin/products/${product.id}/edit`} className="border-2 border-ink bg-white p-1.5 hover:bg-sky" aria-label="Edit"><Pencil size={15} /></Link>
                      <button onClick={() => remove(product.id)} className="border-2 border-ink bg-white p-1.5 hover:bg-punch hover:text-white" aria-label="Delete"><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No products yet" description="Create your first product to get started." action={<LinkButton href="/admin/products/new" variant="primary" className="mt-2">New product</LinkButton>} />
      )}
      <Pagination page={page} totalPages={totalPages} onPage={setPage} />
    </div>
  );
}
