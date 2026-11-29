import { prisma } from '../lib/prisma.js';
import { badRequest } from '../lib/errors.js';
import { generateOrderNumber, roundMoney, toNumber } from '../lib/utils.js';
import { cartInclude, assertStock } from './cart.js';
import { calculateTotals, evaluateCoupon } from './pricing.js';

export const orderInclude = {
  items: true,
  statusHistory: { orderBy: { createdAt: 'asc' } },
  user: { select: { id: true, name: true, email: true, phone: true } },
};

export const createOrderFromCart = async ({ cartId, userId, payload }) =>
  prisma.$transaction(
    async (tx) => {
      const cart = await tx.cart.findUnique({ where: { id: cartId }, include: cartInclude });
      if (!cart || cart.items.length === 0) throw badRequest('Your cart is empty');
      assertStock(cart.items);

      const subtotal = roundMoney(
        cart.items.reduce((sum, item) => sum + toNumber(item.variant.price) * item.quantity, 0),
      );

      const couponResult = await evaluateCoupon({
        code: payload.couponCode,
        items: cart.items,
        subtotal,
        userId,
      });

      const totals = calculateTotals({
        subtotal,
        discount: couponResult?.discount ?? 0,
        shippingMethod: payload.shippingMethod,
        freeShipping: couponResult?.freeShipping ?? false,
      });

      const shippingAddress = payload.shippingAddress;
      const billingAddress = payload.sameAsShipping ? shippingAddress : payload.billingAddress ?? shippingAddress;

      const order = await tx.order.create({
        data: {
          number: generateOrderNumber(),
          userId: userId ?? null,
          status: 'PENDING',
          subtotal: totals.subtotal,
          discount: totals.discount,
          shipping: totals.shipping,
          tax: totals.tax,
          total: totals.total,
          couponCode: couponResult?.coupon.code ?? null,
          paymentMethod: 'COD',
          shippingAddress,
          billingAddress,
          shippingMethod: payload.shippingMethod,
          deliveryInstructions: payload.deliveryInstructions ?? null,
          notes: payload.notes ?? null,
          items: {
            create: cart.items.map((item) => ({
              productId: item.variant.productId,
              variantId: item.variantId,
              name: item.variant.product.name,
              sku: item.variant.sku,
              price: item.variant.price,
              quantity: item.quantity,
              total: roundMoney(toNumber(item.variant.price) * item.quantity),
            })),
          },
          statusHistory: {
            create: { status: 'PENDING', note: 'Order placed successfully' },
          },
        },
        include: orderInclude,
      });

      for (const item of cart.items) {
        const updated = await tx.variant.updateMany({
          where: { id: item.variantId, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (updated.count !== 1) throw badRequest(`Insufficient stock for ${item.variant.sku}`);
        await tx.stockMovement.create({
          data: {
            variantId: item.variantId,
            type: 'OUT',
            quantity: item.quantity,
            reason: `Order ${order.number}`,
          },
        });
      }

      if (couponResult) {
        await tx.coupon.update({
          where: { id: couponResult.coupon.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      await tx.cart.delete({ where: { id: cart.id } });

      return order;
    },
    { timeout: 20000 },
  );
