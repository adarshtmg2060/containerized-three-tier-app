'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiDelete, apiGet, apiPost } from '@/lib/api';
import type { Category } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import { Button, Loading } from '@/components/ui';

interface Brand { id: string; name: string; slug: string; active: boolean; _count?: { products: number } }

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryName, setCategoryName] = useState('');
  const [parentId, setParentId] = useState('');
  const [brandName, setBrandName] = useState('');
  const { toast } = useToast();

  const load = () => {
    Promise.all([apiGet<Category[]>('/admin/categories', true), apiGet<Brand[]>('/admin/brands', true)])
      .then(([categoryResponse, brandResponse]) => { setCategories(categoryResponse.data); setBrands(brandResponse.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const addCategory = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await apiPost('/admin/categories', { name: categoryName, parentId: parentId || null, active: true, position: 0 }, true);
      toast('Category created');
      setCategoryName('');
      setParentId('');
      load();
    } catch (error) { toast(error instanceof Error ? error.message : 'Could not create category', 'error'); }
  };

  const addBrand = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await apiPost('/admin/brands', { name: brandName, active: true }, true);
      toast('Brand created');
      setBrandName('');
      load();
    } catch (error) { toast(error instanceof Error ? error.message : 'Could not create brand', 'error'); }
  };

  const remove = async (type: 'categories' | 'brands', id: string) => {
    if (!window.confirm('Delete this item?')) return;
    try {
      await apiDelete(`/admin/${type}/${id}`, true);
      toast('Deleted');
      load();
    } catch (error) { toast(error instanceof Error ? error.message : 'Delete failed', 'error'); }
  };

  if (loading) return <Loading label="Loading catalogue..." />;

  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-3 text-2xl font-black uppercase">Categories</h2>
        <form onSubmit={addCategory} className="brutal-card mb-4 flex flex-wrap items-end gap-3 bg-white p-4">
          <div className="min-w-[200px] flex-1"><label className="brutal-label">New category</label><input required value={categoryName} onChange={(event) => setCategoryName(event.target.value)} className="brutal-input" /></div>
          <div className="min-w-[180px]"><label className="brutal-label">Parent category</label><select value={parentId} onChange={(event) => setParentId(event.target.value)} className="brutal-input"><option value="">— Top level —</option>{categories.filter((category) => !category.parentId).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
          <Button type="submit"><Plus size={16} /> Add</Button>
        </form>
        <div className="brutal-card overflow-x-auto bg-white">
          <table className="w-full text-sm">
            <thead className="border-b-[3px] border-ink"><tr className="text-left"><th className="p-3">Name</th><th className="p-3">Slug</th><th className="p-3">Products</th><th className="p-3">Action</th></tr></thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category.id} className="border-b border-gray-200">
                  <td className="p-3 font-bold">{category.parentId ? `↳ ${category.name}` : category.name}</td>
                  <td className="p-3">{category.slug}</td>
                  <td className="p-3">{category.productCount ?? '—'}</td>
                  <td className="p-3"><button onClick={() => remove('categories', category.id)} className="border-2 border-ink bg-white p-1.5 hover:bg-punch hover:text-white"><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-2xl font-black uppercase">Brands</h2>
        <form onSubmit={addBrand} className="brutal-card mb-4 flex flex-wrap items-end gap-3 bg-white p-4">
          <div className="min-w-[200px] flex-1"><label className="brutal-label">New brand</label><input required value={brandName} onChange={(event) => setBrandName(event.target.value)} className="brutal-input" /></div>
          <Button type="submit"><Plus size={16} /> Add</Button>
        </form>
        <div className="brutal-card overflow-x-auto bg-white">
          <table className="w-full text-sm">
            <thead className="border-b-[3px] border-ink"><tr className="text-left"><th className="p-3">Name</th><th className="p-3">Slug</th><th className="p-3">Products</th><th className="p-3">Action</th></tr></thead>
            <tbody>
              {brands.map((brand) => (
                <tr key={brand.id} className="border-b border-gray-200">
                  <td className="p-3 font-bold">{brand.name}</td><td className="p-3">{brand.slug}</td><td className="p-3">{brand._count?.products ?? '—'}</td>
                  <td className="p-3"><button onClick={() => remove('brands', brand.id)} className="border-2 border-ink bg-white p-1.5 hover:bg-punch hover:text-white"><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
