'use client';

import { useEffect, useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { apiDelete, apiGet, apiPatch } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import { Loading, StatusBadge } from '@/components/ui';

interface Review {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  status: string;
  createdAt: string;
  user: { name: string; email: string };
  product: { name: string; slug: string };
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const load = () => {
    apiGet<Review[]>('/admin/reviews', true).then((response) => setReviews(response.data)).catch(() => setReviews([])).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const setStatus = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await apiPatch(`/admin/reviews/${id}/status`, { status }, true);
      toast('Review updated');
      load();
    } catch (error) { toast(error instanceof Error ? error.message : 'Update failed', 'error'); }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this review?')) return;
    await apiDelete(`/admin/reviews/${id}`, true);
    toast('Review deleted');
    load();
  };

  if (loading) return <Loading label="Loading reviews..." />;

  return (
    <div>
      <div className="mb-5 border-[3px] border-ink bg-lilac p-5 shadow-brutal"><h2 className="text-2xl font-black uppercase">Reviews</h2></div>
      {reviews.length ? (
        <div className="space-y-3">
          {reviews.map((review) => (
            <div key={review.id} className="brutal-card bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-black">{review.user.name}</span>
                <span className="text-xs text-gray-500">on {review.product.name}</span>
                <span className="ml-auto text-xs font-bold">{formatDate(review.createdAt)}</span>
                <StatusBadge status={review.status} />
              </div>
              <p className="mt-2 text-sm font-bold">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)} {review.title}</p>
              <p className="mt-1 text-sm">{review.body}</p>
              <div className="mt-3 flex gap-2">
                <button onClick={() => setStatus(review.id, 'APPROVED')} className="brutal-btn text-xs"><Check size={14} /> Approve</button>
                <button onClick={() => setStatus(review.id, 'REJECTED')} className="brutal-btn text-xs"><X size={14} /> Reject</button>
                <button onClick={() => remove(review.id)} className="brutal-btn-danger text-xs"><Trash2 size={14} /> Delete</button>
              </div>
            </div>
          ))}
        </div>
      ) : <p className="brutal-card p-6 font-bold">No reviews yet.</p>}
    </div>
  );
}
