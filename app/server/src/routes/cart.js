import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncHandler, badRequest, notFound } from '../lib/errors.js';
import { optionalAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { applyCouponSchema, cartItemSchema, cartUpdateSchema } from '../validators/index.js';
import { getOrCreateCart } from '../services/cart.js';
import { calculateTotals, evaluateCoupon } from '../services/pricing.js';
import { serializeCart } from '../lib/serialize.js';

const router = Router();
router.use(optionalAuth);

const identity = (req) => ({ userId: req.user?.id, sessionId: req.headers['x-session-id'] });

const loadCart = (req) => getOrCreateCart(identity(req));

const summaryFor = async (cart, code, userId) => {
  const serialized = serializeCart(cart);
  const couponResult = await evaluateCoupon({
    code,
    items: cart.items,
    subtotal: serialized.subtotal,
    userId,
  });
  const totals = calculateTotals({
    subtotal: serialized.subtotal,
    discount: couponResult?.discount ?? 0,
    shippingMethod: 'standard',
    freeShipping: couponResult?.freeShipping ?? false,
  });
  return {
    ...serialized,
    discount: totals.discount,
    shipping: totals.shipping,
    tax: totals.tax,
    total: totals.total,
    coupon: couponResult ? { code: couponResult.coupon.code, discount: couponResult.discount } : null,
  };
};

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await loadCart(req);
    res.json({ success: true, data: serializeCart(cart) });
  }),
);

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const cart = await loadCart(req);
    res.json({ success: true, data: await summaryFor(cart, req.query.coupon, req.user?.id) });
  }),
);

router.post(
  '/items',
  validate(cartItemSchema),
  asyncHandler(async (req, res) => {
    const cart = await loadCart(req);
    const variant = await prisma.variant.findUnique({
      where: { id: req.body.variantId },
      include: { product: { select: { name: true, status: true } } },
    });
    if (!variant || !variant.active || variant.product.status !== 'ACTIVE') throw notFound('Variant not found');

    const existing = await prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
    });
    const nextQuantity = (existing?.quantity ?? 0) + req.body.quantity;
    if (nextQuantity > variant.stock) throw badRequest(`Only ${variant.stock} unit(s) available`);
    if (nextQuantity > 99) throw badRequest('Maximum quantity per item is 99');

    await prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
      create: { cartId: cart.id, variantId: variant.id, quantity: req.body.quantity },
      update: { quantity: nextQuantity },
    });

    const updated = await loadCart(req);
    res.status(201).json({ success: true, message: 'Added to cart', data: serializeCart(updated) });
  }),
);

router.put(
  '/items/:id',
  validate(cartUpdateSchema),
  asyncHandler(async (req, res) => {
    const cart = await loadCart(req);
    const item = await prisma.cartItem.findFirst({ where: { id: req.params.id, cartId: cart.id }, include: { variant: true } });
    if (!item) throw notFound('Cart item not found');
    if (req.body.quantity > item.variant.stock) throw badRequest(`Only ${item.variant.stock} unit(s) available`);

    await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: req.body.quantity } });
    const updated = await loadCart(req);
    res.json({ success: true, data: serializeCart(updated) });
  }),
);

router.delete(
  '/items/:id',
  asyncHandler(async (req, res) => {
    const cart = await loadCart(req);
    const item = await prisma.cartItem.findFirst({ where: { id: req.params.id, cartId: cart.id } });
    if (!item) throw notFound('Cart item not found');
    await prisma.cartItem.delete({ where: { id: item.id } });
    const updated = await loadCart(req);
    res.json({ success: true, data: serializeCart(updated) });
  }),
);

router.delete(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await loadCart(req);
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    res.json({ success: true, message: 'Cart cleared', data: { items: [], itemCount: 0, subtotal: 0 } });
  }),
);

router.post(
  '/coupon',
  validate(applyCouponSchema),
  asyncHandler(async (req, res) => {
    const cart = await loadCart(req);
    res.json({ success: true, data: await summaryFor(cart, req.body.code, req.user?.id) });
  }),
);

export default router;
