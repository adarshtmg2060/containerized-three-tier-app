import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncHandler, badRequest, notFound } from '../lib/errors.js';
import { protect, optionalAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { checkoutSchema } from '../validators/index.js';
import { listQuerySchema } from '../validators/index.js';
import { getOrCreateCart } from '../services/cart.js';
import { createOrderFromCart, orderInclude } from '../services/order.js';
import { serializeOrder } from '../lib/serialize.js';
import { buildPagination } from '../lib/utils.js';

const router = Router();

router.post(
  '/checkout',
  optionalAuth,
  validate(checkoutSchema),
  asyncHandler(async (req, res) => {
    if (!req.user && !req.body.email) throw badRequest('Email is required for guest checkout');
    const cart = await getOrCreateCart({ userId: req.user?.id, sessionId: req.headers['x-session-id'] });
    if (!cart.items.length) throw badRequest('Your cart is empty');

    const shippingAddress = {
      ...req.body.shippingAddress,
      ...(req.body.email ? { email: req.body.email } : {}),
    };

    const order = await createOrderFromCart({
      cartId: cart.id,
      userId: req.user?.id,
      payload: { ...req.body, shippingAddress },
    });

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: serializeOrder(order),
    });
  }),
);

router.get(
  '/track/:number',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findUnique({
      where: { number: req.params.number },
      select: {
        number: true,
        status: true,
        createdAt: true,
        total: true,
        items: { select: { name: true, quantity: true } },
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) throw notFound('Order not found');
    res.json({
      success: true,
      data: {
        number: order.number,
        status: order.status,
        createdAt: order.createdAt,
        total: Number(order.total),
        items: order.items,
        history: order.statusHistory.map((h) => ({ status: h.status, note: h.note, createdAt: h.createdAt })),
      },
    });
  }),
);

router.use(protect);

router.get(
  '/',
  validate(listQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { page, limit, status } = req.query;
    const where = { userId: req.user.id, ...(status ? { status } : {}) };
    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: orderInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);
    res.json({
      success: true,
      data: orders.map(serializeOrder),
      pagination: buildPagination(page, limit, total),
    });
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: { OR: [{ id: req.params.id }, { number: req.params.id }], userId: req.user.id },
      include: orderInclude,
    });
    if (!order) throw notFound('Order not found');
    res.json({ success: true, data: serializeOrder(order) });
  }),
);

router.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({ where: { id: req.params.id, userId: req.user.id } });
    if (!order) throw notFound('Order not found');
    if (!['PENDING', 'CONFIRMED'].includes(order.status)) throw badRequest('This order can no longer be cancelled');

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'CANCELLED',
        statusHistory: { create: { status: 'CANCELLED', note: 'Cancelled by customer' } },
      },
      include: orderInclude,
    });
    res.json({ success: true, data: serializeOrder(updated) });
  }),
);

export default router;
