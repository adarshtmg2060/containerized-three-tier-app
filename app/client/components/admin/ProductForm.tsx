'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Minus, Plus, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { apiGet, apiPost, apiPut } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/ui';
import type { Category, Product } from '@/lib/types';

interface Brand { id: string; name: string }
interface AttributeValue { id: string; value: string; attribute: { name: string } }

interface VariantDraft {
  id?: string;
  sku: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  image: string;
  active: boolean;
  attributeValueIds: string[];
}

const emptyVariant: VariantDraft = { sku: '', price: '', compareAtPrice: '', stock: '0', image: '', active: true, attributeValueIds: [] };

export default function ProductForm({ id }: { id?: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [attributes, setAttributes] = useState<AttributeValue[]>([]);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    shortDescription: '',
    categoryId: '',
    brandId: '',
    status: 'ACTIVE',
    featured: false,
    seoTitle: '',
    seoDescription: '',
    images: '',
  });
  const [variants, setVariants] = useState<VariantDraft[]>([{ ...emptyVariant }]);

  useEffect(() => {
    Promise.all([
      apiGet<Category[]>('/admin/categories', true),
      apiGet<Brand[]>('/admin/brands', true),
      apiGet<{ id: string; name: string; values: AttributeValue[] }[]>('/admin/attributes', true),
    ])
      .then(([categoryResponse, brandResponse, attributeResponse]) => {
        const flat = categoryResponse.data.flatMap((category) => [category, ...(category.children ?? [])]);
        setCategories(flat);
        setBrands(brandResponse.data);
        setAttributes(attributeResponse.data.flatMap((attribute) => attribute.values.map((value) => ({ ...value, attribute: { name: attribute.name } }))));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    apiGet<Product & { seoTitle?: string; seoDescription?: string }>(`/admin/products/${id}`, true)
      .then((response) => {
        const product = response.data;
        setForm({
          name: product.name,
          description: product.description,
          shortDescription: product.shortDescription ?? '',
          categoryId: product.category?.id ?? '',
          brandId: product.brand?.id ?? '',
          status: product.status ?? 'ACTIVE',
          featured: product.featured,
          seoTitle: product.seoTitle ?? '',
          seoDescription: product.seoDescription ?? '',
          images: product.images.join('\n'),
        });
        setVariants(
          product.variants.map((variant) => ({
            id: variant.id,
            sku: variant.sku,
            price: String(variant.price),
            compareAtPrice: variant.compareAtPrice === null ? '' : String(variant.compareAtPrice),
            stock: String(variant.stock),
            image: variant.image ?? '',
            active: variant.active,
            attributeValueIds: variant.attributes.map((attribute) => attribute.id),
          })),
        );
      })
      .catch((error) => toast(error instanceof Error ? error.message : 'Could not load product', 'error'));
  }, [id, toast]);

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = event.target.type === 'checkbox' ? (event.target as HTMLInputElement).checked : event.target.value;
    setForm({ ...form, [key]: value });
  };

  const setVariant = (index: number, key: keyof VariantDraft, value: string | boolean | string[]) => {
    setVariants((current) => current.map((variant, i) => (i === index ? { ...variant, [key]: value } : variant)));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const payload = {
      ...form,
      categoryId: form.categoryId || null,
      brandId: form.brandId || null,
      images: form.images.split('\n').map((url) => url.trim()).filter(Boolean),
      variants: variants.map((variant) => ({
        ...(variant.id ? { id: variant.id } : {}),
        sku: variant.sku,
        price: Number(variant.price),
        compareAtPrice: variant.compareAtPrice ? Number(variant.compareAtPrice) : null,
        stock: Number(variant.stock),
        image: variant.image || null,
        active: variant.active,
        attributeValueIds: variant.attributeValueIds,
      })),
    };
    try {
      if (id) {
        await apiPut(`/admin/products/${id}`, payload, true);
        toast('Product updated');
      } else {
        await apiPost('/admin/products', payload, true);
        toast('Product created');
      }
      router.push('/admin/products');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not save product', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <section className="brutal-card bg-white p-5">
        <h2 className="mb-4 text-xl font-black uppercase">Basic information</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="brutal-label">Product name</label><input required value={form.name} onChange={set('name')} className="brutal-input" /></div>
          <div className="sm:col-span-2"><label className="brutal-label">Short description</label><input value={form.shortDescription} onChange={set('shortDescription')} className="brutal-input" /></div>
          <div className="sm:col-span-2"><label className="brutal-label">Description</label><textarea required rows={4} value={form.description} onChange={set('description')} className="brutal-input" /></div>
          <div><label className="brutal-label">Category</label><select value={form.categoryId} onChange={set('categoryId')} className="brutal-input"><option value="">— None —</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
          <div><label className="brutal-label">Brand</label><select value={form.brandId} onChange={set('brandId')} className="brutal-input"><option value="">— None —</option>{brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</select></div>
          <div><label className="brutal-label">Status</label><select value={form.status} onChange={set('status')} className="brutal-input"><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></div>
          <label className="flex items-center gap-2 pt-7 text-sm font-bold"><input type="checkbox" checked={form.featured} onChange={set('featured')} className="h-5 w-5 accent-[#111]" /> Featured product</label>
        </div>
      </section>

      <section className="brutal-card bg-white p-5">
        <h2 className="mb-4 text-xl font-black uppercase">Images & SEO</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="brutal-label">Image URLs (one per line)</label><textarea rows={4} value={form.images} onChange={set('images')} className="brutal-input" placeholder="https://..." /></div>
          <div className="space-y-3">
            <div><label className="brutal-label">SEO title</label><input value={form.seoTitle} onChange={set('seoTitle')} className="brutal-input" /></div>
            <div><label className="brutal-label">SEO description</label><input value={form.seoDescription} onChange={set('seoDescription')} className="brutal-input" /></div>
          </div>
        </div>
      </section>

      <section className="brutal-card bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-black uppercase">Variants</h2>
          <button type="button" onClick={() => setVariants((current) => [...current, { ...emptyVariant, sku: `NS-${Date.now().toString().slice(-6)}` }])} className="brutal-btn text-xs">
            <Plus size={14} /> Add variant
          </button>
        </div>
        <div className="space-y-4">
          {variants.map((variant, index) => (
            <div key={variant.id ?? index} className="border-[3px] border-ink bg-yolk p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-black uppercase">Variant {index + 1}</span>
                {variants.length > 1 && (
                  <button type="button" onClick={() => setVariants((current) => current.filter((_, i) => i !== index))} className="brutal-btn-danger text-xs"><Minus size={14} /> Remove</button>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div><label className="brutal-label">SKU</label><input required value={variant.sku} onChange={(event) => setVariant(index, 'sku', event.target.value)} className="brutal-input" /></div>
                <div><label className="brutal-label">Price</label><input type="number" min={0} step="0.01" required value={variant.price} onChange={(event) => setVariant(index, 'price', event.target.value)} className="brutal-input" /></div>
                <div><label className="brutal-label">Compare-at price</label><input type="number" min={0} step="0.01" value={variant.compareAtPrice} onChange={(event) => setVariant(index, 'compareAtPrice', event.target.value)} className="brutal-input" /></div>
                <div><label className="brutal-label">Stock</label><input type="number" min={0} required value={variant.stock} onChange={(event) => setVariant(index, 'stock', event.target.value)} className="brutal-input" /></div>
                <div className="sm:col-span-2"><label className="brutal-label">Variant image URL</label><input value={variant.image} onChange={(event) => setVariant(index, 'image', event.target.value)} className="brutal-input" /></div>
                <label className="flex items-center gap-2 pt-7 text-sm font-bold"><input type="checkbox" checked={variant.active} onChange={(event) => setVariant(index, 'active', event.target.checked)} className="h-5 w-5 accent-[#111]" /> Active</label>
              </div>
              {attributes.length > 0 && (
                <div className="mt-4">
                  <p className="brutal-label">Attributes</p>
                  <div className="flex flex-wrap gap-2">
                    {attributes.map((attribute) => {
                      const checked = variant.attributeValueIds.includes(attribute.id);
                      return (
                        <label key={attribute.id} className={`cursor-pointer border-2 border-ink px-2 py-1 text-xs font-bold ${checked ? 'bg-ink text-white' : 'bg-white'}`}>
                          <input
                            type="checkbox"
                            className="hidden"
                            checked={checked}
                            onChange={() =>
                              setVariant(index, 'attributeValueIds', checked ? variant.attributeValueIds.filter((value) => value !== attribute.id) : [...variant.attributeValueIds, attribute.id])
                            }
                          />
                          {attribute.attribute.name}: {attribute.value}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="primary" disabled={busy}><Save size={16} /> {busy ? 'Saving...' : 'Save product'}</Button>
        <Link href="/admin/products" className="brutal-btn">Cancel</Link>
      </div>
    </form>
  );
}
