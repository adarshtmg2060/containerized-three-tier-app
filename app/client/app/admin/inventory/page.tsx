'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { money } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import { Button, Loading } from '@/components/ui';

interface InventoryItem {
  id: string;
  sku: string;
  stock: number;
  price: number;
  productName: string;
  productSlug: string;
}

export default function AdminInventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [adjustments, setAdjustments] = useState<Record<string, { quantity: string; type: string; reason: string }>>({});
  const { toast } = useToast();

  const load = () => {
    apiGet<InventoryItem[]>('/admin/inventory', true).then((response) => setItems(response.data)).catch(() => setItems([])).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const apply = async (id: string) => {
    const values = adjustments[id];
    if (!values?.quantity || !values.reason) return toast('Enter quantity and reason', 'error');
    try {
      await apiPost(`/admin/variants/${id}/stock`, {
        quantity: Number(values.quantity),
        type: values.type,
        reason: values.reason,
      }, true);
      toast('Stock updated');
      setAdjustments((current) => ({ ...current, [id]: { quantity: '', type: 'ADJUSTMENT', reason: '' } }));
      load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Stock update failed', 'error');
    }
  };

  if (loading) return <Loading label="Loading inventory..." />;

  return (
    <div>
      <div className="mb-5 border-[3px] border-ink bg-mint p-5 shadow-brutal">
        <h2 className="text-2xl font-black uppercase">Inventory</h2>
        <p className="text-sm font-bold">Adjust stock, monitor low-stock variants and track movements.</p>
      </div>
      <div className="brutal-card overflow-x-auto bg-white">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="border-b-[3px] border-ink"><tr className="text-left"><th className="p-3">Product</th><th className="p-3">SKU</th><th className="p-3">Price</th><th className="p-3">Stock</th><th className="p-3">Adjustment</th></tr></thead>
          <tbody>
            {items.map((item) => {
              const values = adjustments[item.id] ?? { quantity: '', type: 'ADJUSTMENT', reason: '' };
              return (
                <tr key={item.id} className="border-b border-gray-200">
                  <td className="p-3 font-bold">{item.productName}</td>
                  <td className="p-3">{item.sku}</td>
                  <td className="p-3">{money(item.price)}</td>
                  <td className="p-3"><span className={`brutal-badge ${item.stock <= 5 ? 'bg-punch text-white' : 'bg-mint'}`}>{item.stock}</span></td>
                  <td className="p-3">
                    <div className="flex flex-wrap items-center gap-1">
                      <input type="number" min={1} placeholder="Qty" value={values.quantity} onChange={(event) => setAdjustments((current) => ({ ...current, [item.id]: { ...values, quantity: event.target.value } }))} className="brutal-input w-20 px-2 py-1" />
                      <select value={values.type} onChange={(event) => setAdjustments((current) => ({ ...current, [item.id]: { ...values, type: event.target.value } }))} className="brutal-input w-auto px-2 py-1">
                        <option value="ADJUSTMENT">Set</option><option value="IN">Stock in</option><option value="OUT">Stock out</option>
                      </select>
                      <input placeholder="Reason" value={values.reason} onChange={(event) => setAdjustments((current) => ({ ...current, [item.id]: { ...values, reason: event.target.value } }))} className="brutal-input w-36 px-2 py-1" />
                      <Button onClick={() => apply(item.id)} className="text-xs">Apply</Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
