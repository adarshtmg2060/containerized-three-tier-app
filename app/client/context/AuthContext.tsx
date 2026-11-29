'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiGet, apiPost, clearToken, getToken, setToken } from '@/lib/api';
import type { User } from '@/lib/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const response = await apiGet<{ user: User }>('/auth/me', true);
      setUser(response.data.user);
    } catch {
      clearToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await apiPost<{ token: string; user: User }>('/auth/login', {
      email,
      password,
      sessionId: getSessionIdSafe(),
    });
    setToken(response.data.token);
    setUser(response.data.user);
    window.dispatchEvent(new Event('neostore:auth'));
  }, []);

  const register = useCallback(async (name: string, email: string, password: string, phone?: string) => {
    const response = await apiPost<{ token: string; user: User }>('/auth/register', { name, email, password, phone });
    setToken(response.data.token);
    setUser(response.data.user);
    window.dispatchEvent(new Event('neostore:auth'));
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    window.dispatchEvent(new Event('neostore:auth'));
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refresh, isAdmin: user?.role === 'ADMIN' }),
    [user, loading, login, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const getSessionIdSafe = () => {
  if (typeof window === 'undefined') return undefined;
  let id = window.localStorage.getItem('neostore_session');
  if (!id) {
    id = window.crypto.randomUUID();
    window.localStorage.setItem('neostore_session', id);
  }
  return id;
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
