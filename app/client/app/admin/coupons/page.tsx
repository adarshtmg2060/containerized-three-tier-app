'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api';
import { formatDate, money } from '@/lib/format';
import type { Coupon } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import { Button, Loading } from '@/components/ui';

const empty = {
  code: '', type: 'PERCENT', value: '10', minOrderValue: '', maxDiscount: '', usageLimit: '',
  expiresAt: '', firstOrderOnly: false, freeShipping: false, active: true,
};

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...empty });
  const { toast } = useToast();

  const load = () => {
    apiGet<Coupon[]>('/admin/coupons', true).then((response) => setCoupons(response.data)).catch(() => setCoupons([])).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const edit = (coupon: Coupon) => {
    setEditingId(coupon.id);
    setForm({
      code: coupon.code,
      type: coupon.type,
      value: String(coupon.value),
      minOrderValue: coupon.minOrderValue === null ? '' : String(coupon.minOrderValue),
      maxDiscount: coupon.maxDiscount === null ? '' : String(coupon.maxDiscount),
      usageLimit: coupon.usageLimit === null ? '' : String(coupon.usageLimit),
      expiresAt: coupon.expiresAt ? coupon.expiresAt.slice(0, 10) : '',
      firstOrderOnly: coupon.firstOrderOnly,
      freeShipping: coupon.freeShipping,
      active: coupon.active,
    });
    setShowForm(true);
  };

  const reset = () => { setForm({ ...empty }); setEditingId(null); setShowForm(false); };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload = {
      code: form.code.toUpperCase(),
      type: form.type,
      value: Number(form.value),
      minOrderValue: form.minOrderValue ? Number(form.minOrderValue) : null,
      maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : null,
      usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
      expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59Z`).toISOString() : null,
      firstOrderOnly: form.firstOrderOnly,
      freeShipping: form.freeShipping,
      active: form.active,
    };
    try {
      if (editingId) await apiPut(`/admin/coupons/${editingId}`, payload, true);
      else await apiPost('/admin/coupons', payload, true);
      toast(editingId ? 'Coupon updated' : 'Coupon created');
      reset();
      load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not save coupon', 'error');
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this coupon?')) return;
    try {
      await apiDelete(`/admin/coupons/${id}`, true);
      toast('Coupon deleted');
      load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Delete failed', 'error');
    }
  };

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const target = event.target;
    const value = target instanceof HTMLInputElement && target.type === 'checkbox' ? target.checked : target.value;
    setForm({ ...form, [key]: value });
  };

  if (loading) return <Loading label="Loading coupons..." />;

  return (
    <div>
      <div className="mb-5 flex items-center justify-between border-[3px] border-ink bg-yolk p-5 shadow-brutal">
        <h2 className="text-2xl font-black uppercase">Coupons & promotions</h2>
        <Button onClick={() => (showForm ? reset() : setShowForm(true))}>{showForm ? 'Close' : <><Plus size={16} /> New coupon</>}</Button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="brutal-card mb-5 bg-white p-5">
          <h3 className="mb-4 text-xl font-black uppercase">{editingId ? 'Edit coupon' : 'New coupon'}</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div><label className="brutal-label">Code</label><input required value={form.code} onChange={set('code')} className="brutal-input" /></div>
            <div><label className="brutal-label">Type</label><select value={form.type} onChange={set('type')} className="brutal-input"><option value="PERCENT">Percentage</option><option value="FIXED">Fixed amount</option></select></div>
            <div><label className="brutal-label">Value</label><input type="number" min={0} required value={form.value} onChange={set('value')} className="brutal-input" /></div>
            <div><label className="brutal-label">Minimum order</label><input type="number" min={0} value={form.minOrderValue} onChange={set('minOrderValue')} className="brutal-input" /></div>
            <div><label className="brutal-label">Maximum discount</label><input type="number" min={0} value={form.maxDiscount} onChange={set('maxDiscount')} className="brutal-input" /></div>
            <div><label className="brutal-label">Usage limit</label><input type="number" min={1} value={form.usageLimit} onChange={set('usageLimit')} className="brutal-input" /></div>
            <div><label className="brutal-label">Expires at</label><input type="date" value={form.expiresAt} onChange={set('expiresAt')} className="brutal-input" /></div>
            <label className="flex items-center gap-2 pt-7 text-sm font-bold"><input type="checkbox" checked={form.freeShipping} onChange={set('freeShipping')} className="h-5 w-5 accent-[#111]" /> Free shipping</label>
            <label className="flex items-center gap-2 pt-7 text-sm font-bold"><input type="checkbox" checked={form.firstOrderOnly} onChange={set('firstOrderOnly')} className="h-5 w-5 accent-[#111]" /> First order only</label>
            <label className="flex items-center gap-2 pt-7 text-sm font-bold"><input type="checkbox" checked={form.active} onChange={set('active')} className="h-5 w-5 accent-[#111]" /> Active</label>
          </div>
          <Button type="submit" variant="primary" className="mt-4">Save coupon</Button>
        </form>
      )}

      <div className="brutal-card overflow-x-auto bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b-[3px] border-ink"><tr className="text-left"><th className="p-3">Code</th><th className="p-3">Discount</th><th className="p-3">Min order</th><th className="p-3">Usage</th><th className="p-3">Expires</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
          <tbody>
            {coupons.map((coupon) => (
              <tr key={coupon.id} className="border-b border-gray-200">
                <td className="p-3 font-black">{coupon.code}</td>
                <td className="p-3">{coupon.type === 'PERCENT' ? `${coupon.value}%` : money(coupon.value)}{coupon.freeShipping && ' + free shipping'}</td>
                <td className="p-3">{coupon.minOrderValue === null ? '—' : money(coupon.minOrderValue)}</td>
                <td className="p-3">{coupon.usedCount}{coupon.usageLimit ? ` / ${coupon.usageLimit}` : ''}</td>
                <td className="p-3">{coupon.expiresAt ? formatDate(coupon.expiresAt) : 'Never'}</td>
                <td className="p-3"><span className={`brutal-badge ${coupon.active ? 'bg-mint' : 'bg-gray-300'}`}>{coupon.active ? 'Active' : 'Inactive'}</span></td>
                <td className="p-3 flex gap-2"><Button onClick={() => edit(coupon)} className="text-xs">Edit</Button><button onClick={() => remove(coupon.id)} className="border-2 border-ink bg-white p-1.5 hover:bg-punch hover:text-white"><Trash2 size={15} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
