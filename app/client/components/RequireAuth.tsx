'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Loading } from './ui';

export default function RequireAuth({ children, admin = false }: { children: React.ReactNode; admin?: boolean }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    else if (admin && user.role !== 'ADMIN') router.push('/');
  }, [user, loading, admin, router]);

  if (loading || !user || (admin && user.role !== 'ADMIN')) return <Loading label="Checking access..." />;
  return <>{children}</>;
}
