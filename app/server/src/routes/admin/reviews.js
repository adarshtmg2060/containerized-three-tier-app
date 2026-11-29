import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { asyncHandler } from '../../lib/errors.js';
import { validate } from '../../middlewares/validate.js';
import { buildPagination } from '../../lib/utils.js';

const router = Router();

router.get(
  '/reviews',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const where = req.query.status ? { status: String(req.query.status) } : {};
    const [reviews, total] = await Promise.all([
      prisma.review.findMany({
        where,
        include: { user: { select: { name: true, email: true } }, product: { select: { name: true, slug: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.review.count({ where }),
    ]);
    res.json({ success: true, data: reviews, pagination: buildPagination(page, limit, total) });
  }),
);

router.patch(
  '/reviews/:id/status',
  validate(z.object({ status: z.enum(['PENDING', 'APPROVED', 'REJECTED']) })),
  asyncHandler(async (req, res) => {
    const review = await prisma.review.update({ where: { id: req.params.id }, data: { status: req.body.status } });
    res.json({ success: true, data: review });
  }),
);

router.delete(
  '/reviews/:id',
  asyncHandler(async (req, res) => {
    await prisma.review.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Review deleted' });
  }),
);

export default router;
