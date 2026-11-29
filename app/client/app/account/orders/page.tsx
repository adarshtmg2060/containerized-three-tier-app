'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/api';
import { formatDate, money } from '@/lib/format';
import type { Order } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import { EmptyState, Loading, Pagination, StatusBadge } from '@/components/ui';

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);
  const { toast } = useToast();

  const load = () => {
    setLoading(true);
    apiGet<Order[]>(`/orders?page=${page}&limit=10`, true)
      .then((response) => {
        setOrders(response.data);
        setTotalPages(response.pagination?.totalPages ?? 1);
      })
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [page]);

  const cancel = async (order: Order) => {
    try {
      await apiPost(`/orders/${order.id}/cancel`, {}, true);
      toast('Order cancelled');
      load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not cancel order', 'error');
    }
  };

  if (loading) return <Loading label="Loading orders..." />;
  if (!orders.length) return <EmptyState title="No orders yet" description="Your orders will show up here." action={<Link href="/products" className="brutal-btn-primary mt-2">Shop now</Link>} />;

  return (
    <div className="space-y-4">
      {orders.map((order) => (
        <div key={order.id} className="brutal-card bg-white">
          <button onClick={() => setExpanded(expanded === order.id ? null : order.id)} className="flex w-full flex-wrap items-center gap-3 p-4 text-left">
            <div className="flex-1">
              <p className="font-black">{order.number}</p>
              <p className="text-xs font-bold text-gray-500">{formatDate(order.createdAt)} • {order.items.length} item(s)</p>
            </div>
            <StatusBadge status={order.status} />
            <span className="font-black">{money(order.total)}</span>
            {expanded === order.id ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {expanded === order.id && (
            <div className="border-t-[3px] border-ink p-4">
              <div className="space-y-2">
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-3 text-sm">
                    <span className="flex-1 font-bold">{item.name} × {item.quantity}</span>
                    <span className="font-black">{money(item.total)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t-2 border-dashed border-gray-300 pt-4">
                <span className="text-sm font-bold">Payment: {order.paymentMethod}</span>
                <span className="text-sm font-bold">Shipping: {order.shippingMethod}</span>
                {['PENDING', 'CONFIRMED'].includes(order.status) && (
                  <button onClick={() => cancel(order)} className="brutal-btn-danger ml-auto text-xs">Cancel order</button>
                )}
                <Link href={`/track?number=${order.number}`} className="brutal-btn ml-auto text-xs">Track</Link>
              </div>
              {order.statusHistory.length > 0 && (
                <ol className="mt-4 space-y-1 border-l-4 border-ink pl-4 text-xs font-bold">
                  {order.statusHistory.map((entry, index) => (
                    <li key={index}>{entry.status} — {entry.note} ({formatDate(entry.createdAt)})</li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      ))}
      <Pagination page={page} totalPages={totalPages} onPage={setPage} />
    </div>
  );
}
