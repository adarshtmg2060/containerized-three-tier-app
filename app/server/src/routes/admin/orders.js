import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { asyncHandler, notFound } from '../../lib/errors.js';
import { validate } from '../../middlewares/validate.js';
import { orderStatusSchema } from '../../validators/index.js';
import { orderInclude } from '../../services/order.js';
import { serializeOrder } from '../../lib/serialize.js';
import { buildPagination } from '../../lib/utils.js';

const router = Router();

router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const { status, search, from, to } = req.query;

    const createdAt = {};
    if (from) createdAt.gte = new Date(String(from));
    if (to) {
      const end = new Date(String(to));
      end.setHours(23, 59, 59, 999);
      createdAt.lte = end;
    }

    const where = {
      ...(status ? { status } : {}),
      ...(search ? { OR: [{ number: { contains: String(search) } }, { user: { email: { contains: String(search) } } }] } : {}),
      ...(Object.keys(createdAt).length ? { createdAt } : {}),
    };

    const [orders, total] = await Promise.all([
      prisma.order.findMany({ where, include: orderInclude, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.order.count({ where }),
    ]);

    res.json({ success: true, data: orders.map(serializeOrder), pagination: buildPagination(page, limit, total) });
  }),
);

router.get(
  '/orders/:id',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: { OR: [{ id: req.params.id }, { number: req.params.id }] },
      include: orderInclude,
    });
    if (!order) throw notFound('Order not found');
    res.json({ success: true, data: serializeOrder(order) });
  }),
);

router.patch(
  '/orders/:id/status',
  validate(orderStatusSchema),
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) throw notFound('Order not found');

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: req.body.status,
        paidAt: req.body.status === 'DELIVERED' ? order.paidAt ?? new Date() : order.paidAt,
        statusHistory: { create: { status: req.body.status, note: req.body.note ?? null } },
      },
      include: orderInclude,
    });
    res.json({ success: true, data: serializeOrder(updated) });
  }),
);

router.post(
  '/orders/bulk-status',
  validate(z.object({ ids: z.array(z.string()).min(1), status: orderStatusSchema.shape.status, note: z.string().max(200).optional() })),
  asyncHandler(async (req, res) => {
    const { ids, status, note } = req.body;
    await prisma.$transaction(
      ids.map((id) =>
        prisma.order.update({
          where: { id },
          data: { status, statusHistory: { create: { status, note: note ?? 'Bulk status update' } } },
        }),
      ),
    );
    res.json({ success: true, message: `${ids.length} order(s) updated` });
  }),
);

router.patch(
  '/orders/:id/assign',
  validate(z.object({ deliveryPerson: z.string().min(2).max(100) })),
  asyncHandler(async (req, res) => {
    const order = await prisma.order.update({
      where: { id: req.params.id },
      data: {
        deliveryPerson: req.body.deliveryPerson,
        statusHistory: { create: { status: 'SHIPPED', note: `Assigned to ${req.body.deliveryPerson}` } },
      },
      include: orderInclude,
    });
    res.json({ success: true, data: serializeOrder(order) });
  }),
);

router.get(
  '/orders/:id/invoice',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: { OR: [{ id: req.params.id }, { number: req.params.id }] },
      include: orderInclude,
    });
    if (!order) throw notFound('Order not found');
    res.json({ success: true, data: serializeOrder(order) });
  }),
);

router.get(
  '/orders/:id/packing-slip',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: { OR: [{ id: req.params.id }, { number: req.params.id }] },
      include: orderInclude,
    });
    if (!order) throw notFound('Order not found');
    res.json({
      success: true,
      data: {
        number: order.number,
        createdAt: order.createdAt,
        shippingAddress: order.shippingAddress,
        items: serializeOrder(order).items,
      },
    });
  }),
);

export default router;
