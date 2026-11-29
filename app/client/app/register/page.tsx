'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: event.target.value });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await register(form.name, form.email, form.password, form.phone || undefined);
      toast('Account created. Welcome!');
      router.push('/account');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Registration failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="brutal-card bg-white p-7">
        <span className="brutal-badge bg-mint">Join the store</span>
        <h1 className="mt-4 text-3xl font-black uppercase">Create account</h1>
        <p className="mt-1 text-sm font-semibold text-gray-600">Faster checkout, order history and wishlist.</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div><label className="brutal-label">Full name</label><input required minLength={2} value={form.name} onChange={set('name')} className="brutal-input" /></div>
          <div><label className="brutal-label">Email</label><input type="email" required value={form.email} onChange={set('email')} className="brutal-input" /></div>
          <div><label className="brutal-label">Phone (optional)</label><input value={form.phone} onChange={set('phone')} className="brutal-input" /></div>
          <div><label className="brutal-label">Password</label><input type="password" required minLength={6} value={form.password} onChange={set('password')} className="brutal-input" /></div>
          <button disabled={busy} className="brutal-btn-primary w-full py-3">{busy ? 'Creating...' : 'Create account'}</button>
        </form>

        <p className="mt-5 text-sm font-bold">
          Already registered? <Link href="/login" className="underline">Log in</Link>
        </p>
      </div>
    </div>
  );
}
