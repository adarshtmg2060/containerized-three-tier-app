import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { asyncHandler, badRequest, notFound } from '../../lib/errors.js';
import { validate } from '../../middlewares/validate.js';
import { categorySchema, categoryUpdateSchema, brandSchema, brandUpdateSchema } from '../../validators/index.js';
import { slugify } from '../../lib/utils.js';

const router = Router();

const uniqueSlug = async (model, name, excludeId) => {
  const base = slugify(name) || `${model}-${Date.now()}`;
  let slug = base;
  let counter = 1;
  while (await prisma[model].findFirst({ where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: { id: true } })) {
    slug = `${base}-${counter++}`;
  }
  return slug;
};

router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const categories = await prisma.category.findMany({
      include: { children: true, _count: { select: { products: true } } },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
    });
    res.json({ success: true, data: categories });
  }),
);

router.post(
  '/categories',
  validate(categorySchema),
  asyncHandler(async (req, res) => {
    const category = await prisma.category.create({
      data: { ...req.body, slug: await uniqueSlug('category', req.body.name) },
    });
    res.status(201).json({ success: true, data: category });
  }),
);

router.put(
  '/categories/:id',
  validate(categoryUpdateSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.category.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound('Category not found');
    const category = await prisma.category.update({
      where: { id: existing.id },
      data: {
        ...req.body,
        slug: req.body.name && req.body.name !== existing.name ? await uniqueSlug('category', req.body.name, existing.id) : undefined,
      },
    });
    res.json({ success: true, data: category });
  }),
);

router.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const category = await prisma.category.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { products: true, children: true } } },
    });
    if (!category) throw notFound('Category not found');
    if (category._count.children > 0 || category._count.products > 0) {
      throw badRequest('Move or delete child categories and products before deleting this category');
    }
    await prisma.category.delete({ where: { id: category.id } });
    res.json({ success: true, message: 'Category deleted' });
  }),
);

router.get(
  '/brands',
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await prisma.brand.findMany({ include: { _count: { select: { products: true } } }, orderBy: { name: 'asc' } }) });
  }),
);

router.post(
  '/brands',
  validate(brandSchema),
  asyncHandler(async (req, res) => {
    const brand = await prisma.brand.create({ data: { ...req.body, slug: await uniqueSlug('brand', req.body.name) } });
    res.status(201).json({ success: true, data: brand });
  }),
);

router.put(
  '/brands/:id',
  validate(brandUpdateSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.brand.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound('Brand not found');
    const brand = await prisma.brand.update({
      where: { id: existing.id },
      data: {
        ...req.body,
        slug: req.body.name && req.body.name !== existing.name ? await uniqueSlug('brand', req.body.name, existing.id) : undefined,
      },
    });
    res.json({ success: true, data: brand });
  }),
);

router.delete(
  '/brands/:id',
  asyncHandler(async (req, res) => {
    const brand = await prisma.brand.findUnique({ where: { id: req.params.id }, include: { _count: { select: { products: true } } } });
    if (!brand) throw notFound('Brand not found');
    if (brand._count.products > 0) throw badRequest('Move products to another brand before deleting this brand');
    await prisma.brand.delete({ where: { id: brand.id } });
    res.json({ success: true, message: 'Brand deleted' });
  }),
);

export default router;
