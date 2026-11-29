'use client';

import { useEffect, useState } from 'react';
import { Eye, Printer, Search } from 'lucide-react';
import { apiGet, apiPatch } from '@/lib/api';
import { formatDateTime, money } from '@/lib/format';
import type { Order } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import { Button, Loading, Pagination, StatusBadge } from '@/components/ui';

const statuses = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED', 'REFUNDED'];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Order | null>(null);
  const [newStatus, setNewStatus] = useState('PENDING');
  const [note, setNote] = useState('');
  const [person, setPerson] = useState('');
  const { toast } = useToast();

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    apiGet<Order[]>(`/admin/orders?${params}`, true)
      .then((response) => {
        setOrders(response.data);
        setTotalPages(response.pagination?.totalPages ?? 1);
      })
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  };
  useEffect(load, [page, status]);

  const open = async (id: string) => {
    const response = await apiGet<Order>(`/admin/orders/${id}`, true);
    setDetail(response.data);
    setNewStatus(response.data.status);
    setPerson(response.data.deliveryPerson ?? '');
  };

  const updateStatus = async () => {
    if (!detail) return;
    try {
      const response = await apiPatch<Order>(`/admin/orders/${detail.id}/status`, { status: newStatus, note: note || undefined }, true);
      setDetail(response.data);
      setNote('');
      toast('Order status updated');
      load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Update failed', 'error');
    }
  };

  const assign = async () => {
    if (!detail || !person.trim()) return;
    try {
      const response = await apiPatch<Order>(`/admin/orders/${detail.id}/assign`, { deliveryPerson: person }, true);
      setDetail(response.data);
      toast('Delivery personnel assigned');
      load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Assignment failed', 'error');
    }
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3 border-[3px] border-ink bg-sky p-5 shadow-brutal">
        <h2 className="text-2xl font-black uppercase">Orders</h2>
        <div className="ml-auto flex flex-wrap gap-2">
          <form onSubmit={(event) => { event.preventDefault(); setPage(1); load(); }} className="flex gap-2">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search number or email" className="brutal-input w-52" />
            <button className="brutal-btn"><Search size={16} /></button>
          </form>
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="brutal-input w-auto">
            <option value="">All statuses</option>
            {statuses.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
      </div>

      {loading ? <Loading label="Loading orders..." /> : (
        <div className="brutal-card overflow-x-auto bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b-[3px] border-ink"><tr className="text-left"><th className="p-3">Order</th><th className="p-3">Date</th><th className="p-3">Items</th><th className="p-3">Total</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-gray-200">
                  <td className="p-3 font-black">{order.number}</td>
                  <td className="p-3">{formatDateTime(order.createdAt)}</td>
                  <td className="p-3">{order.items.length}</td>
                  <td className="p-3 font-black">{money(order.total)}</td>
                  <td className="p-3"><StatusBadge status={order.status} /></td>
                  <td className="p-3"><button onClick={() => open(order.id)} className="brutal-btn text-xs"><Eye size={14} /> View</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} totalPages={totalPages} onPage={setPage} />

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setDetail(null)}>
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto border-[3px] border-ink bg-white shadow-brutal-lg" onClick={(event) => event.stopPropagation()}>
            <div className="sticky top-0 flex items-center justify-between border-b-[3px] border-ink bg-yolk p-4">
              <h3 className="text-xl font-black uppercase">{detail.number}</h3>
              <button onClick={() => setDetail(null)} className="brutal-btn">Close</button>
            </div>

            <div id="invoice-print" className="space-y-5 p-5">
              <div className="flex flex-wrap justify-between gap-4">
                <div><p className="font-black">NeoStore</p><p className="text-sm">Single-vendor store</p></div>
                <div className="text-right"><p className="font-black">{detail.number}</p><p className="text-sm">{formatDateTime(detail.createdAt)}</p><StatusBadge status={detail.status} /></div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="border-2 border-ink p-3"><p className="font-black uppercase">Shipping address</p><p className="text-sm">{detail.shippingAddress.fullName}</p><p className="text-sm">{detail.shippingAddress.line1}, {detail.shippingAddress.city}</p><p className="text-sm">{detail.shippingAddress.phone}</p></div>
                <div className="border-2 border-ink p-3"><p className="font-black uppercase">Payment & delivery</p><p className="text-sm">{detail.paymentMethod} • {detail.shippingMethod}</p><p className="text-sm">Assigned to: {detail.deliveryPerson ?? '—'}</p></div>
              </div>

              <table className="w-full text-sm">
                <thead className="border-b-2 border-ink"><tr className="text-left"><th className="py-2">Item</th><th>Qty</th><th>Price</th><th className="text-right">Total</th></tr></thead>
                <tbody>
                  {detail.items.map((item) => (
                    <tr key={item.id} className="border-b border-gray-200"><td className="py-2 font-bold">{item.name}</td><td>{item.quantity}</td><td>{money(item.price)}</td><td className="text-right font-black">{money(item.total)}</td></tr>
                  ))}
                </tbody>
              </table>

              <div className="ml-auto max-w-xs space-y-1 text-sm font-bold">
                <div className="flex justify-between"><span>Subtotal</span><span>{money(detail.subtotal)}</span></div>
                <div className="flex justify-between"><span>Discount</span><span>- {money(detail.discount)}</span></div>
                <div className="flex justify-between"><span>Shipping</span><span>{money(detail.shipping)}</span></div>
                <div className="flex justify-between"><span>Tax</span><span>{money(detail.tax)}</span></div>
                <div className="flex justify-between border-t-[3px] border-ink pt-2 text-lg font-black"><span>Total</span><span>{money(detail.total)}</span></div>
              </div>

              <div className="border-t-2 border-dashed border-gray-300 pt-4">
                <p className="mb-2 font-black uppercase">Status history</p>
                <ol className="space-y-1 text-xs font-bold">{detail.statusHistory.map((entry, index) => <li key={index}>{entry.status} — {entry.note} ({formatDateTime(entry.createdAt)})</li>)}</ol>
              </div>
            </div>

            <div className="sticky bottom-0 space-y-3 border-t-[3px] border-ink bg-white p-4">
              <div className="flex flex-wrap gap-2">
                <select value={newStatus} onChange={(event) => setNewStatus(event.target.value)} className="brutal-input w-auto">{statuses.map((value) => <option key={value} value={value}>{value}</option>)}</select>
                <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Status note" className="brutal-input flex-1" />
                <Button onClick={updateStatus}>Update status</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <input value={person} onChange={(event) => setPerson(event.target.value)} placeholder="Delivery person" className="brutal-input flex-1" />
                <Button onClick={assign}>Assign</Button>
                <Button onClick={() => window.print()}><Printer size={16} /> Print invoice</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
