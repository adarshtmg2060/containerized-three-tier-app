import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncHandler, conflict, notFound } from '../lib/errors.js';
import { protect } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { z } from 'zod';
import { addressSchema, addressUpdateSchema, profileSchema, reviewSchema } from '../validators/index.js';
import { serializeProductListItem, serializeUser } from '../lib/serialize.js';

const router = Router();
router.use(protect);

router.get(
  '/profile',
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: serializeUser(req.user) });
  }),
);

router.put(
  '/profile',
  validate(profileSchema),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.update({ where: { id: req.user.id }, data: req.body });
    res.json({ success: true, data: serializeUser(user) });
  }),
);

router.delete(
  '/profile',
  asyncHandler(async (req, res) => {
    await prisma.user.update({ where: { id: req.user.id }, data: { active: false, email: `deleted-${Date.now()}@deleted.local` } });
    res.json({ success: true, message: 'Account deactivated' });
  }),
);

router.get(
  '/addresses',
  asyncHandler(async (req, res) => {
    res.json({
      success: true,
      data: await prisma.address.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' } }),
    });
  }),
);

router.post(
  '/addresses',
  validate(addressSchema),
  asyncHandler(async (req, res) => {
    if (req.body.isDefault) {
      await prisma.address.updateMany({ where: { userId: req.user.id, type: req.body.type }, data: { isDefault: false } });
    }
    const address = await prisma.address.create({ data: { ...req.body, userId: req.user.id } });
    res.status(201).json({ success: true, data: address });
  }),
);

router.put(
  '/addresses/:id',
  validate(addressUpdateSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.address.findFirst({ where: { id: req.params.id, userId: req.user.id } });
    if (!existing) throw notFound('Address not found');
    if (req.body.isDefault) {
      await prisma.address.updateMany({ where: { userId: req.user.id, type: req.body.type ?? existing.type }, data: { isDefault: false } });
    }
    const address = await prisma.address.update({ where: { id: existing.id }, data: req.body });
    res.json({ success: true, data: address });
  }),
);

router.delete(
  '/addresses/:id',
  asyncHandler(async (req, res) => {
    const result = await prisma.address.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
    if (!result.count) throw notFound('Address not found');
    res.json({ success: true, message: 'Address deleted' });
  }),
);

router.get(
  '/wishlist',
  asyncHandler(async (req, res) => {
    const items = await prisma.wishlistItem.findMany({
      where: { userId: req.user.id },
      include: {
        product: {
          include: {
            category: true,
            brand: true,
            images: { orderBy: { position: 'asc' } },
            variants: { where: { active: true }, include: { attributeValues: { include: { attributeValue: { include: { attribute: true } } } } } },
            reviews: { select: { rating: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: items.map((item) => serializeProductListItem(item.product)) });
  }),
);

router.post(
  '/wishlist',
  validate(z.object({ productId: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({ where: { id: req.body.productId } });
    if (!product) throw notFound('Product not found');
    const existing = await prisma.wishlistItem.findUnique({
      where: { userId_productId: { userId: req.user.id, productId: product.id } },
    });
    if (existing) throw conflict('Product is already in your wishlist');
    await prisma.wishlistItem.create({ data: { userId: req.user.id, productId: product.id } });
    res.status(201).json({ success: true, message: 'Added to wishlist' });
  }),
);

router.delete(
  '/wishlist/:productId',
  asyncHandler(async (req, res) => {
    await prisma.wishlistItem.deleteMany({ where: { userId: req.user.id, productId: req.params.productId } });
    res.json({ success: true, message: 'Removed from wishlist' });
  }),
);

router.post(
  '/reviews',
  validate(reviewSchema.extend({ productId: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const { productId, rating, title, body } = req.body;
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw notFound('Product not found');

    const review = await prisma.review.upsert({
      where: { userId_productId: { userId: req.user.id, productId } },
      create: { userId: req.user.id, productId, rating, title: title ?? null, body },
      update: { rating, title: title ?? null, body, status: 'PENDING' },
    });
    res.status(201).json({ success: true, message: 'Review submitted for moderation', data: review });
  }),
);

export default router;
