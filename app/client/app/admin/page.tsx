'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
import { formatDate, money } from '@/lib/format';
import { Loading, StatusBadge } from '@/components/ui';

interface DashboardData {
  stats: {
    totalRevenue: number;
    totalOrders: number;
    totalCustomers: number;
    totalProducts: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    todaySales: number;
    monthlySales: number;
    averageOrderValue: number;
  };
  salesChart: { date: string; orders: number; revenue: number }[];
  bestSelling: { productId: string; name: string; unitsSold: number; revenue: number }[];
  recentOrders: { id: string; number: string; status: string; total: number; createdAt: string; itemCount: number }[];
  lowStock: { id: string; sku: string; stock: number; productName: string; productSlug: string }[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    apiGet<DashboardData>('/admin/dashboard', true).then((response) => setData(response.data)).catch(() => setData(null));
  }, []);

  if (!data) return <Loading label="Loading dashboard..." />;
  const stats = data.stats;
  const cards = [
    { label: 'Total revenue', value: money(stats.totalRevenue), color: 'bg-yolk' },
    { label: 'Total orders', value: stats.totalOrders, color: 'bg-sky' },
    { label: 'Customers', value: stats.totalCustomers, color: 'bg-mint' },
    { label: 'Products', value: stats.totalProducts, color: 'bg-lilac' },
    { label: "Today's sales", value: money(stats.todaySales), color: 'bg-white' },
    { label: 'Monthly sales', value: money(stats.monthlySales), color: 'bg-white' },
    { label: 'Pending orders', value: stats.pendingOrders, color: 'bg-punch text-white' },
    { label: 'Completed orders', value: stats.completedOrders, color: 'bg-white' },
    { label: 'Cancelled orders', value: stats.cancelledOrders, color: 'bg-white' },
    { label: 'Avg. order value', value: money(stats.averageOrderValue), color: 'bg-white' },
  ];
  const maxRevenue = Math.max(...data.salesChart.map((row) => row.revenue), 1);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className={`border-[3px] border-ink p-4 shadow-brutal-sm ${card.color}`}>
            <p className="text-xs font-black uppercase">{card.label}</p>
            <p className="mt-1 text-xl font-black">{card.value}</p>
          </div>
        ))}
      </div>

      <section className="brutal-card bg-white p-5">
        <h2 className="mb-4 text-xl font-black uppercase">Revenue — last 7 days</h2>
        {data.salesChart.length ? (
          <div className="flex h-52 items-end gap-3 overflow-x-auto border-b-[3px] border-ink pb-1">
            {data.salesChart.map((row) => (
              <div key={row.date} className="flex min-w-[70px] flex-1 flex-col items-center gap-2">
                <div className="flex h-full w-full items-end">
                  <div className="w-full border-[3px] border-ink bg-yolk" style={{ height: `${Math.max(4, (row.revenue / maxRevenue) * 100)}%` }} title={money(row.revenue)} />
                </div>
                <span className="text-[10px] font-bold">{row.date.slice(5)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="font-bold text-gray-500">No sales in the last 7 days.</p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="brutal-card bg-white p-5">
          <h2 className="mb-4 text-xl font-black uppercase">Best-selling products</h2>
          {data.bestSelling.length ? (
            <table className="w-full text-sm">
              <thead><tr className="border-b-[3px] border-ink text-left"><th className="pb-2">Product</th><th className="pb-2">Units</th><th className="pb-2">Revenue</th></tr></thead>
              <tbody>
                {data.bestSelling.map((item) => (
                  <tr key={item.productId} className="border-b border-gray-200">
                    <td className="py-2 font-bold">{item.name}</td>
                    <td className="py-2">{item.unitsSold}</td>
                    <td className="py-2 font-black">{money(item.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="font-bold text-gray-500">No data yet.</p>}
        </section>

        <section className="brutal-card bg-white p-5">
          <h2 className="mb-4 text-xl font-black uppercase">Recent orders</h2>
          {data.recentOrders.length ? (
            <div className="space-y-2">
              {data.recentOrders.map((order) => (
                <Link key={order.id} href={`/admin/orders?order=${order.id}`} className="flex items-center gap-3 border-2 border-ink p-2 hover:bg-yolk">
                  <span className="flex-1 text-sm font-black">{order.number}</span>
                  <StatusBadge status={order.status} />
                  <span className="text-sm font-black">{money(order.total)}</span>
                </Link>
              ))}
            </div>
          ) : <p className="font-bold text-gray-500">No orders yet.</p>}
        </section>
      </div>

      <section className="brutal-card bg-punch p-5 text-white">
        <h2 className="mb-4 text-xl font-black uppercase">Low-stock alerts</h2>
        {data.lowStock.length ? (
          <div className="flex flex-wrap gap-3">
            {data.lowStock.map((item) => (
              <Link key={item.id} href="/admin/inventory" className="border-[3px] border-white bg-white px-3 py-2 text-sm font-bold text-ink">
                {item.productName} ({item.sku}) — <span className="font-black">{item.stock} left</span>
              </Link>
            ))}
          </div>
        ) : <p className="font-bold">All variants have healthy stock. {formatDate(new Date())}</p>}
      </section>
    </div>
  );
}
