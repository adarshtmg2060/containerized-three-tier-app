'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api';
import type { Cart } from '@/lib/types';

interface CartContextValue {
  cart: Cart | null;
  loading: boolean;
  refresh: () => Promise<void>;
  add: (variantId: string, quantity?: number) => Promise<void>;
  update: (itemId: string, quantity: number) => Promise<void>;
  remove: (itemId: string) => Promise<void>;
  clear: () => Promise<void>;
  applyCoupon: (code: string) => Promise<Cart>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const response = await apiGet<Cart>('/cart');
      setCart(response.data);
    } catch {
      setCart(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const onAuth = () => {
      setLoading(true);
      refresh();
    };
    window.addEventListener('neostore:auth', onAuth);
    return () => window.removeEventListener('neostore:auth', onAuth);
  }, [refresh]);

  const add = useCallback(
    async (variantId: string, quantity = 1) => {
      const response = await apiPost<Cart>('/cart/items', { variantId, quantity });
      setCart(response.data);
    },
    [],
  );

  const update = useCallback(async (itemId: string, quantity: number) => {
    const response = await apiPut<Cart>(`/cart/items/${itemId}`, { quantity });
    setCart(response.data);
  }, []);

  const remove = useCallback(async (itemId: string) => {
    const response = await apiDelete<Cart>(`/cart/items/${itemId}`);
    setCart(response.data);
  }, []);

  const clear = useCallback(async () => {
    await apiDelete('/cart');
    setCart({ id: '', items: [], itemCount: 0, subtotal: 0 });
  }, []);

  const applyCoupon = useCallback(async (code: string) => {
    const response = await apiPost<Cart>('/cart/coupon', { code });
    setCart(response.data);
    return response.data;
  }, []);

  const value = useMemo(
    () => ({ cart, loading, refresh, add, update, remove, clear, applyCoupon }),
    [cart, loading, refresh, add, update, remove, clear, applyCoupon],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
