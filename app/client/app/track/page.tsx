'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { formatDateTime, money } from '@/lib/format';
import { Loading, StatusBadge } from '@/components/ui';

interface Tracking {
  number: string;
  status: string;
  createdAt: string;
  total: number;
  items: { name: string; quantity: number }[];
  history: { status: string; note: string | null; createdAt: string }[];
}

function TrackInner() {
  const params = useSearchParams();
  const [number, setNumber] = useState(params.get('number') ?? '');
  const [result, setResult] = useState<Tracking | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const search = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!number.trim()) return;
    setLoading(true);
    setError('');
    try {
      const response = await apiGet<Tracking>(`/orders/track/${encodeURIComponent(number.trim())}`);
      setResult(response.data);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Order not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (params.get('number')) search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 border-[3px] border-ink bg-sky p-5 shadow-brutal">
        <h1 className="text-3xl font-black uppercase">Track your order</h1>
        <p className="mt-1 font-bold">Enter the order number from your confirmation.</p>
      </div>

      <form onSubmit={search} className="mb-6 flex gap-2">
        <input value={number} onChange={(event) => setNumber(event.target.value)} placeholder="e.g. NS-20260101-ABC123" className="brutal-input" />
        <button className="brutal-btn-primary" disabled={loading}><Search size={18} /> Track</button>
      </form>

      {loading && <Loading label="Finding your order..." />}
      {error && <p className="brutal-card bg-punch p-4 font-bold text-white">{error}</p>}

      {result && (
        <div className="space-y-5">
          <div className="brutal-card bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold uppercase text-gray-500">Order number</p>
                <p className="text-xl font-black">{result.number}</p>
              </div>
              <StatusBadge status={result.status} />
            </div>
            <p className="mt-3 text-sm font-bold">Placed on {formatDateTime(result.createdAt)} • Total {money(result.total)}</p>
            <div className="mt-4 border-t-2 border-dashed border-gray-300 pt-4">
              {result.items.map((item, index) => (
                <p key={index} className="text-sm font-bold">{item.name} × {item.quantity}</p>
              ))}
            </div>
          </div>

          <div className="brutal-card bg-yolk p-5">
            <h2 className="mb-4 font-black uppercase">Status timeline</h2>
            <ol className="space-y-4 border-l-4 border-ink pl-5">
              {result.history.map((entry, index) => (
                <li key={index} className="relative">
                  <span className="absolute -left-[27px] top-1 h-4 w-4 border-[3px] border-ink bg-white" />
                  <p className="font-black">{entry.status}</p>
                  {entry.note && <p className="text-sm">{entry.note}</p>}
                  <p className="text-xs font-bold text-gray-600">{formatDateTime(entry.createdAt)}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense fallback={<Loading label="Loading tracker..." />}>
      <TrackInner />
    </Suspense>
  );
}
