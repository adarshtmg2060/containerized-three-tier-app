'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { formatDate, money } from '@/lib/format';
import { Button, Loading } from '@/components/ui';

const tabs = ['sales', 'products', 'inventory', 'customers', 'tax', 'coupons'] as const;
type Tab = (typeof tabs)[number];

export default function AdminReportsPage() {
  const [tab, setTab] = useState<Tab>('sales');
  const [data, setData] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const path = tab === 'tax' ? 'tax-shipping' : tab;
    apiGet(`/admin/reports/${path}`, true)
      .then((response) => setData(response.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [tab]);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2 border-[3px] border-ink bg-yolk p-5 shadow-brutal">
        <h2 className="mr-auto text-2xl font-black uppercase">Reports</h2>
        {(['orders', 'products', 'customers'] as const).map((type) => (
          <a key={type} href={`http://localhost:4000/api/admin/reports/export?type=${type}`} className="brutal-btn text-xs"><Download size={14} /> {type} CSV</a>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((value) => (
          <button key={value} onClick={() => setTab(value)} className={`brutal-badge ${tab === value ? 'bg-ink text-white' : 'bg-white'}`}>{value}</button>
        ))}
      </div>

      {loading ? <Loading label="Building report..." /> : <ReportView tab={tab} data={data} />}
    </div>
  );
}

function ReportView({ tab, data }: { tab: Tab; data: unknown }) {
  if (data === null) return <p className="brutal-card p-6 font-bold">Could not load report.</p>;

  if (tab === 'sales') {
    const rows = data as { date: string; orders: number; revenue: number; tax: number; shipping: number }[];
    return <Table headers={['Date', 'Orders', 'Revenue', 'Tax', 'Shipping']} rows={rows.map((row) => [row.date, row.orders, money(row.revenue), money(row.tax), money(row.shipping)])} />;
  }
  if (tab === 'products') {
    const rows = data as { name: string; sku: string; unitsSold: number; revenue: number }[];
    return <Table headers={['Product', 'SKU', 'Units sold', 'Revenue']} rows={rows.map((row) => [row.name, row.sku, row.unitsSold, money(row.revenue)])} />;
  }
  if (tab === 'inventory') {
    const value = data as { inventoryValue: number; totalVariants: number; outOfStock: number; lowStock: number; items: { sku: string; productName: string; stock: number; price: number; value: number }[] };
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Inventory value" value={money(value.inventoryValue)} />
          <Stat label="Variants" value={value.totalVariants} />
          <Stat label="Out of stock" value={value.outOfStock} />
          <Stat label="Low stock" value={value.lowStock} />
        </div>
        <Table headers={['Product', 'SKU', 'Stock', 'Price', 'Value']} rows={value.items.map((item) => [item.productName, item.sku, item.stock, money(item.price), money(item.value)])} />
      </div>
    );
  }
  if (tab === 'customers') {
    const rows = data as { user: { name: string; email: string } | null; orders: number; totalSpent: number }[];
    return <Table headers={['Customer', 'Email', 'Orders', 'Total spent']} rows={rows.map((row) => [row.user?.name ?? 'Guest', row.user?.email ?? '—', row.orders, money(row.totalSpent)])} />;
  }
  if (tab === 'tax') {
    const value = data as { taxCollected: number; shippingCollected: number; discountsGiven: number; netRevenue: number };
    return <div className="grid grid-cols-2 gap-3 md:grid-cols-4"><Stat label="Tax collected" value={money(value.taxCollected)} /><Stat label="Shipping collected" value={money(value.shippingCollected)} /><Stat label="Discounts given" value={money(value.discountsGiven)} /><Stat label="Net revenue" value={money(value.netRevenue)} /></div>;
  }
  const value = data as { coupons: { code: string; usedCount: number; usageLimit: number | null; active: boolean }[]; usage: { code: string; orders: number; discountGiven: number }[] };
  return (
    <div className="space-y-5">
      <Table headers={['Coupon', 'Uses', 'Limit', 'Status']} rows={value.coupons.map((coupon) => [coupon.code, coupon.usedCount, coupon.usageLimit ?? '∞', coupon.active ? 'Active' : 'Inactive'])} />
      <Table headers={['Code', 'Orders', 'Discount given']} rows={value.usage.map((row) => [row.code, row.orders, money(row.discountGiven)])} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="border-[3px] border-ink bg-white p-4 shadow-brutal-sm"><p className="text-xs font-black uppercase">{label}</p><p className="mt-1 text-xl font-black">{value}</p></div>;
}

function Table({ headers, rows }: { headers: string[]; rows: (string | number)[][] }) {
  if (!rows.length) return <p className="brutal-card p-6 font-bold">No data for this report.</p>;
  return (
    <div className="brutal-card overflow-x-auto bg-white">
      <table className="w-full text-sm">
        <thead className="border-b-[3px] border-ink"><tr>{headers.map((header) => <th key={header} className="p-3 text-left">{header}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={index} className="border-b border-gray-200">{row.map((cell, cellIndex) => <td key={cellIndex} className="p-3">{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
