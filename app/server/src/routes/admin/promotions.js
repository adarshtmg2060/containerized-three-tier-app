import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { asyncHandler, notFound } from '../../lib/errors.js';
import { validate } from '../../middlewares/validate.js';
import { couponSchema, couponUpdateSchema } from '../../validators/index.js';
import { buildPagination } from '../../lib/utils.js';

const router = Router();

router.get(
  '/coupons',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const where = req.query.search ? { code: { contains: String(req.query.search).toUpperCase() } } : {};
    const [coupons, total] = await Promise.all([
      prisma.coupon.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.coupon.count({ where }),
    ]);
    res.json({ success: true, data: coupons, pagination: buildPagination(page, limit, total) });
  }),
);

router.post(
  '/coupons',
  validate(couponSchema),
  asyncHandler(async (req, res) => {
    const data = { ...req.body };
    if (data.expiresAt) data.expiresAt = new Date(data.expiresAt);
    for (const key of ['minOrderValue', 'maxDiscount']) {
      if (data[key] === null || data[key] === undefined) delete data[key];
    }
    const coupon = await prisma.coupon.create({ data });
    res.status(201).json({ success: true, data: coupon });
  }),
);

router.put(
  '/coupons/:id',
  validate(couponUpdateSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.coupon.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound('Coupon not found');
    const data = { ...req.body };
    if (data.expiresAt) data.expiresAt = new Date(data.expiresAt);
    const coupon = await prisma.coupon.update({ where: { id: existing.id }, data });
    res.json({ success: true, data: coupon });
  }),
);

router.delete(
  '/coupons/:id',
  asyncHandler(async (req, res) => {
    await prisma.coupon.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Coupon deleted' });
  }),
);

export default router;
