'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { apiDelete, apiPost, apiPut } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { Button } from '@/components/ui';

export default function ProfilePage() {
  const { user, refresh, logout } = useAuth();
  const { toast } = useToast();
  const [profile, setProfile] = useState({ name: user?.name ?? '', phone: user?.phone ?? '' });
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState(false);

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await apiPut('/account/profile', profile, true);
      await refresh();
      toast('Profile updated');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Update failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await apiPost('/auth/change-password', password, true);
      setPassword({ currentPassword: '', newPassword: '' });
      toast('Password updated');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Password change failed', 'error');
    }
  };

  const deactivate = async () => {
    if (!window.confirm('Deactivate your account? This cannot be undone from the UI.')) return;
    try {
      await apiDelete('/account/profile', true);
      logout();
      toast('Account deactivated');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not deactivate account', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <section className="brutal-card bg-white p-5">
        <h2 className="mb-4 text-xl font-black uppercase">Profile details</h2>
        <form onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2">
          <div><label className="brutal-label">Name</label><input value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} className="brutal-input" /></div>
          <div><label className="brutal-label">Phone</label><input value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} className="brutal-input" /></div>
          <div><label className="brutal-label">Email</label><input value={user?.email ?? ''} disabled className="brutal-input bg-gray-100" /></div>
          <div><label className="brutal-label">Member since</label><input value={user ? formatDate(user.createdAt) : ''} disabled className="brutal-input bg-gray-100" /></div>
          <div className="sm:col-span-2"><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</Button></div>
        </form>
      </section>

      <section className="brutal-card bg-white p-5">
        <h2 className="mb-4 text-xl font-black uppercase">Change password</h2>
        <form onSubmit={changePassword} className="grid gap-4 sm:grid-cols-2">
          <div><label className="brutal-label">Current password</label><input type="password" required value={password.currentPassword} onChange={(event) => setPassword({ ...password, currentPassword: event.target.value })} className="brutal-input" /></div>
          <div><label className="brutal-label">New password</label><input type="password" required minLength={6} value={password.newPassword} onChange={(event) => setPassword({ ...password, newPassword: event.target.value })} className="brutal-input" /></div>
          <div><Button type="submit">Update password</Button></div>
        </form>
      </section>

      <section className="brutal-card bg-punch p-5 text-white">
        <h2 className="mb-2 text-xl font-black uppercase">Danger zone</h2>
        <p className="mb-4 text-sm font-bold">Deactivating your account disables login and hides your data.</p>
        <Button variant="danger" onClick={deactivate} className="border-white bg-white text-ink">Deactivate account</Button>
      </section>
    </div>
  );
}
