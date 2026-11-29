import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { asyncHandler, notFound } from '../../lib/errors.js';
import { validate } from '../../middlewares/validate.js';
import { serializeUser } from '../../lib/serialize.js';
import { buildPagination } from '../../lib/utils.js';

const router = Router();

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const where = req.query.search
      ? { OR: [{ name: { contains: String(req.query.search) } }, { email: { contains: String(req.query.search) } }] }
      : {};
    const [users, total] = await Promise.all([
      prisma.user.findMany({ where, include: { _count: { select: { orders: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.user.count({ where }),
    ]);
    res.json({
      success: true,
      data: users.map((user) => ({ ...serializeUser(user), orderCount: user._count.orders })),
      pagination: buildPagination(page, limit, total),
    });
  }),
);

router.get(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: { addresses: true, orders: { orderBy: { createdAt: 'desc' }, take: 10 }, _count: { select: { orders: true, reviews: true } } },
    });
    if (!user) throw notFound('User not found');
    res.json({
      success: true,
      data: {
        ...serializeUser(user),
        addresses: user.addresses,
        orderCount: user._count.orders,
        reviewCount: user._count.reviews,
        recentOrders: user.orders.map((order) => ({
          id: order.id,
          number: order.number,
          status: order.status,
          total: Number(order.total),
          createdAt: order.createdAt,
        })),
      },
    });
  }),
);

router.patch(
  '/users/:id',
  validate(z.object({ role: z.enum(['USER', 'ADMIN']).optional(), active: z.boolean().optional() }).refine((data) => Object.keys(data).length > 0, 'No fields to update')),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.update({ where: { id: req.params.id }, data: req.body });
    res.json({ success: true, data: serializeUser(user) });
  }),
);

router.get(
  '/audit-logs',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({ include: { user: { select: { name: true, email: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.auditLog.count(),
    ]);
    res.json({ success: true, data: logs, pagination: buildPagination(page, limit, total) });
  }),
);

export default router;
