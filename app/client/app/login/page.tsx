'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { login } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await login(email, password);
      toast('Welcome back!');
      router.push(params.get('next') ?? '/account');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Login failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="brutal-card bg-white p-7">
        <span className="brutal-badge bg-yolk">Welcome back</span>
        <h1 className="mt-4 text-3xl font-black uppercase">Log in</h1>
        <p className="mt-1 text-sm font-semibold text-gray-600">Access your orders, addresses and wishlist.</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div><label className="brutal-label">Email</label><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="brutal-input" /></div>
          <div><label className="brutal-label">Password</label><input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} className="brutal-input" /></div>
          <button disabled={busy} className="brutal-btn-primary w-full py-3">{busy ? 'Logging in...' : 'Log in'}</button>
        </form>

        <p className="mt-5 text-sm font-bold">
          No account? <Link href="/register" className="underline">Create one</Link>
        </p>

        <div className="mt-6 border-t-2 border-dashed border-gray-300 pt-4 text-xs">
          <p className="font-black uppercase">Demo accounts</p>
          <p className="mt-1">Customer: customer@neostore.test / customer123</p>
          <p>Admin: admin@neostore.test / admin123</p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="brutal-card p-8">Loading...</div>}>
      <LoginInner />
    </Suspense>
  );
}
