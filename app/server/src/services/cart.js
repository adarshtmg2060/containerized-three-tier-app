import { prisma } from '../lib/prisma.js';
import { badRequest } from '../lib/errors.js';

export const cartInclude = {
  items: {
    include: {
      variant: {
        include: {
          product: {
            include: { images: { orderBy: { position: 'asc' }, take: 1 } },
          },
          attributeValues: {
            include: { attributeValue: { include: { attribute: true } } },
          },
        },
      },
    },
    orderBy: { id: 'asc' },
  },
};

export const findCart = async ({ userId, sessionId }) => {
  const where = userId ? { userId } : sessionId ? { sessionId } : null;
  if (!where) return null;
  return prisma.cart.findFirst({ where, include: cartInclude });
};

export const getOrCreateCart = async ({ userId, sessionId }) => {
  const existing = await findCart({ userId, sessionId });
  if (existing) return existing;

  return prisma.cart.create({
    data: {
      userId: userId ?? null,
      sessionId: userId ? null : sessionId,
    },
    include: cartInclude,
  });
};

export const mergeGuestCart = async ({ userId, sessionId }) => {
  if (!userId || !sessionId) return;
  const guestCart = await prisma.cart.findFirst({ where: { sessionId }, include: { items: true } });
  if (!guestCart) return;

  const userCart = await getOrCreateCart({ userId });
  for (const item of guestCart.items) {
    const existing = await prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: userCart.id, variantId: item.variantId } },
    });
    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: Math.min(99, existing.quantity + item.quantity) },
      });
    } else {
      await prisma.cartItem.create({
        data: { cartId: userCart.id, variantId: item.variantId, quantity: item.quantity },
      });
    }
  }
  await prisma.cart.delete({ where: { id: guestCart.id } });
};

export const assertStock = (items) => {
  const insufficient = items.find((item) => item.variant.stock < item.quantity);
  if (insufficient) {
    throw badRequest(`Only ${insufficient.variant.stock} unit(s) available for ${insufficient.variant.sku}.`);
  }
};
