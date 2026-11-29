'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPatch } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { User } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import { Loading, Pagination } from '@/components/ui';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<(User & { orderCount: number })[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const load = () => {
    setLoading(true);
    apiGet<(User & { orderCount: number })[]>(`/admin/users?page=${page}&limit=20`, true)
      .then((response) => { setUsers(response.data); setTotalPages(response.pagination?.totalPages ?? 1); })
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  };
  useEffect(load, [page]);

  const update = async (id: string, data: { role?: 'USER' | 'ADMIN'; active?: boolean }) => {
    try {
      await apiPatch(`/admin/users/${id}`, data, true);
      toast('User updated');
      load();
    } catch (error) { toast(error instanceof Error ? error.message : 'Update failed', 'error'); }
  };

  if (loading) return <Loading label="Loading users..." />;

  return (
    <div>
      <div className="mb-5 border-[3px] border-ink bg-white p-5 shadow-brutal"><h2 className="text-2xl font-black uppercase">Users</h2></div>
      <div className="brutal-card overflow-x-auto bg-white">
        <table className="w-full min-w-[700px] text-sm">
          <thead className="border-b-[3px] border-ink"><tr className="text-left"><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Orders</th><th className="p-3">Joined</th><th className="p-3">Role</th><th className="p-3">Status</th></tr></thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-gray-200">
                <td className="p-3 font-bold">{user.name}</td>
                <td className="p-3">{user.email}</td>
                <td className="p-3">{user.orderCount}</td>
                <td className="p-3">{formatDate(user.createdAt)}</td>
                <td className="p-3"><select value={user.role} onChange={(event) => update(user.id, { role: event.target.value as 'USER' | 'ADMIN' })} className="brutal-input w-auto py-1"><option value="USER">USER</option><option value="ADMIN">ADMIN</option></select></td>
                <td className="p-3"><button onClick={() => update(user.id, { active: !user.active })} className={`brutal-badge ${user.active ? 'bg-mint' : 'bg-punch text-white'}`}>{user.active ? 'Active' : 'Inactive'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} totalPages={totalPages} onPage={setPage} />
    </div>
  );
}
