'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiDelete, apiGet, apiPost } from '@/lib/api';
import type { Address } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import { Button, EmptyState, Loading } from '@/components/ui';

const empty: Address = { type: 'SHIPPING', fullName: '', phone: '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'BD', isDefault: false };

export default function AddressesPage() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<Address>(empty);
  const [showForm, setShowForm] = useState(false);
  const { toast } = useToast();

  const load = () => {
    apiGet<Address[]>('/account/addresses', true)
      .then((response) => setAddresses(response.data))
      .catch(() => setAddresses([]))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await apiPost('/account/addresses', form, true);
      toast('Address saved');
      setForm(empty);
      setShowForm(false);
      load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not save address', 'error');
    }
  };

  const remove = async (id?: string) => {
    if (!id) return;
    try {
      await apiDelete(`/account/addresses/${id}`, true);
      toast('Address deleted');
      load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not delete address', 'error');
    }
  };

  const set = (key: keyof Address) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [key]: event.target.value });

  if (loading) return <Loading label="Loading addresses..." />;

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button onClick={() => setShowForm((value) => !value)}>{showForm ? 'Close' : <><Plus size={16} /> Add address</>}</Button>
      </div>

      {showForm && (
        <form onSubmit={save} className="brutal-card bg-yolk p-5">
          <h2 className="mb-4 text-xl font-black uppercase">New address</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="brutal-label">Type</label><select value={form.type} onChange={set('type')} className="brutal-input"><option value="SHIPPING">Shipping</option><option value="BILLING">Billing</option></select></div>
            <div><label className="brutal-label">Full name</label><input required value={form.fullName} onChange={set('fullName')} className="brutal-input" /></div>
            <div><label className="brutal-label">Phone</label><input required value={form.phone} onChange={set('phone')} className="brutal-input" /></div>
            <div><label className="brutal-label">Address line 1</label><input required value={form.line1} onChange={set('line1')} className="brutal-input" /></div>
            <div><label className="brutal-label">Address line 2</label><input value={form.line2 ?? ''} onChange={set('line2')} className="brutal-input" /></div>
            <div><label className="brutal-label">City</label><input required value={form.city} onChange={set('city')} className="brutal-input" /></div>
            <div><label className="brutal-label">State</label><input value={form.state ?? ''} onChange={set('state')} className="brutal-input" /></div>
            <div><label className="brutal-label">Postal code</label><input required value={form.postalCode} onChange={set('postalCode')} className="brutal-input" /></div>
            <div><label className="brutal-label">Country</label><input required value={form.country} onChange={set('country')} className="brutal-input" /></div>
            <label className="flex items-end gap-2 pb-3 text-sm font-bold"><input type="checkbox" checked={form.isDefault} onChange={(event) => setForm({ ...form, isDefault: event.target.checked })} className="h-5 w-5 accent-[#111]" /> Set as default</label>
          </div>
          <Button type="submit" variant="primary" className="mt-4">Save address</Button>
        </form>
      )}

      {addresses.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {addresses.map((address) => (
            <div key={address.id} className="brutal-card bg-white p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="brutal-badge bg-sky">{address.type}</span>
                {address.isDefault && <span className="brutal-badge bg-mint">Default</span>}
              </div>
              <p className="font-black">{address.fullName}</p>
              <p className="text-sm">{address.line1}{address.line2 ? `, ${address.line2}` : ''}</p>
              <p className="text-sm">{address.city}, {address.state ?? ''} {address.postalCode}, {address.country}</p>
              <p className="mt-1 text-sm font-bold">{address.phone}</p>
              <button onClick={() => remove(address.id)} className="mt-3 brutal-btn-danger text-xs"><Trash2 size={14} /> Delete</button>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="No saved addresses" description="Add an address to speed up checkout." />
      )}
    </div>
  );
}
