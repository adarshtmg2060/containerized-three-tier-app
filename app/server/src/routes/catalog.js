import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncHandler, notFound } from '../lib/errors.js';
import { validate } from '../middlewares/validate.js';
import { listQuerySchema } from '../validators/index.js';
import { buildPagination, toNumber } from '../lib/utils.js';
import { serializeProductListItem } from '../lib/serialize.js';

const router = Router();

const productInclude = {
  category: true,
  brand: true,
  images: { orderBy: { position: 'asc' } },
  variants: {
    where: { active: true },
    include: { attributeValues: { include: { attributeValue: { include: { attribute: true } } } } },
  },
  reviews: { select: { rating: true } },
};

const buildProductWhere = async (query) => {
  const where = { status: 'ACTIVE' };

  if (query.search) {
    where.OR = [
      { name: { contains: query.search } },
      { shortDescription: { contains: query.search } },
      { description: { contains: query.search } },
      { brand: { name: { contains: query.search } } },
    ];
  }

  if (query.category) {
    const category = await prisma.category.findFirst({
      where: { OR: [{ slug: query.category }, { id: query.category }] },
    });
    if (!category) return null;
    const ids = await getDescendantIds(category.id);
    where.categoryId = { in: ids };
  }

  if (query.brand) {
    const brand = await prisma.brand.findFirst({
      where: { OR: [{ slug: query.brand }, { id: query.brand }, { name: query.brand }] },
    });
    if (!brand) return null;
    where.brandId = brand.id;
  }

  const variantFilter = { active: true };
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    variantFilter.price = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
    };
  }

  const attributeFilters = [];
  if (query.color) attributeFilters.push({ name: 'Color', value: query.color });
  if (query.size) attributeFilters.push({ name: 'Size', value: query.size });
  if (query.attribute) {
    const [name, value] = String(query.attribute).split(':');
    if (name && value) attributeFilters.push({ name, value });
  }

  if (attributeFilters.length) {
    variantFilter.attributeValues = {
      some: {
        attributeValue: {
          OR: attributeFilters.map((filter) => ({ value: filter.value, attribute: { name: filter.name } })),
        },
      },
    };
  }

  if (Object.keys(variantFilter).length > 1) where.variants = { some: variantFilter };

  return where;
};

const getDescendantIds = async (rootId) => {
  const all = await prisma.category.findMany({ select: { id: true, parentId: true } });
  const ids = [rootId];
  let changed = true;
  while (changed) {
    changed = false;
    for (const category of all) {
      if (category.parentId && ids.includes(category.parentId) && !ids.includes(category.id)) {
        ids.push(category.id);
        changed = true;
      }
    }
  }
  return ids;
};

const sortProducts = (products, sort) => {
  const priceOf = (p) => (p.variants.length ? Math.min(...p.variants.map((v) => toNumber(v.price))) : 0);
  const ratingOf = (p) =>
    p.reviews.length ? p.reviews.reduce((sum, r) => sum + r.rating, 0) / p.reviews.length : 0;

  switch (sort) {
    case 'price-asc':
      return [...products].sort((a, b) => priceOf(a) - priceOf(b));
    case 'price-desc':
      return [...products].sort((a, b) => priceOf(b) - priceOf(a));
    case 'rating':
      return [...products].sort((a, b) => ratingOf(b) - ratingOf(a) || b.createdAt - a.createdAt);
    case 'popularity':
      return [...products].sort((a, b) => b.reviews.length - a.reviews.length || b.createdAt - a.createdAt);
    default:
      return [...products].sort((a, b) => b.createdAt - a.createdAt);
  }
};

router.get(
  '/products',
  validate(listQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.query;
    const where = await buildProductWhere(query);
    if (where === null) {
      return res.json({ success: true, data: [], pagination: buildPagination(query.page, query.limit, 0), filters: {} });
    }

    const products = await prisma.product.findMany({ where, include: productInclude, take: 1000 });
    const sorted = sortProducts(products, query.sort);
    const start = (query.page - 1) * query.limit;
    const pageItems = sorted.slice(start, start + query.limit).map(serializeProductListItem);

    const [allAttributes, minMax] = await Promise.all([
      prisma.attribute.findMany({ include: { values: true }, orderBy: { name: 'asc' } }),
      prisma.variant.aggregate({ _min: { price: true }, _max: { price: true }, where: { active: true } }),
    ]);

    res.json({
      success: true,
      data: pageItems,
      pagination: buildPagination(query.page, query.limit, sorted.length),
      filters: {
        attributes: allAttributes.map((a) => ({ id: a.id, name: a.name, values: a.values.map((v) => v.value) })),
        priceRange: { min: toNumber(minMax._min.price), max: toNumber(minMax._max.price) },
      },
    });
  }),
);

router.get(
  '/products/home',
  asyncHandler(async (_req, res) => {
    const baseWhere = { status: 'ACTIVE' };
    const [featured, latest, bestSelling, trending, categories, brands] = await Promise.all([
      prisma.product.findMany({ where: { ...baseWhere, featured: true }, include: productInclude, take: 8 }),
      prisma.product.findMany({ where: baseWhere, include: productInclude, orderBy: { createdAt: 'desc' }, take: 8 }),
      prisma.product.findMany({
        where: baseWhere,
        include: productInclude,
        orderBy: { orderItems: { _count: 'desc' } },
        take: 8,
      }),
      prisma.product.findMany({
        where: baseWhere,
        include: productInclude,
        orderBy: [{ reviews: { _count: 'desc' } }, { createdAt: 'desc' }],
        take: 8,
      }),
      prisma.category.findMany({
        where: { active: true, parentId: null },
        include: { children: { where: { active: true } }, _count: { select: { products: true } } },
        orderBy: { position: 'asc' },
        take: 12,
      }),
      prisma.brand.findMany({ where: { active: true }, take: 12, orderBy: { name: 'asc' } }),
    ]);

    const map = (items) => items.map(serializeProductListItem);
    res.json({
      success: true,
      data: {
        featured: map(featured),
        latest: map(latest),
        bestSelling: map(bestSelling),
        trending: map(trending),
        categories: categories.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          image: c.image,
          productCount: c._count.products,
          children: c.children.map((child) => ({ id: child.id, name: child.name, slug: child.slug })),
        })),
        brands,
      },
    });
  }),
);

router.get(
  '/products/:slug',
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findFirst({
      where: { OR: [{ slug: req.params.slug }, { id: req.params.slug }], status: 'ACTIVE' },
      include: {
        ...productInclude,
        reviews: {
          include: { user: { select: { name: true, id: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!product) throw notFound('Product not found');

    const related = await prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        id: { not: product.id },
        OR: [{ categoryId: product.categoryId }, { brandId: product.brandId }],
      },
      include: productInclude,
      take: 8,
    });

    const ratings = product.reviews.map((r) => r.rating);
    const breakdown = [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: ratings.filter((rating) => rating === star).length,
    }));

    res.json({
      success: true,
      data: {
        ...serializeProductListItem(product),
        seoTitle: product.seoTitle,
        seoDescription: product.seoDescription,
        reviews: product.reviews.map((r) => ({
          id: r.id,
          rating: r.rating,
          title: r.title,
          body: r.body,
          createdAt: r.createdAt,
          user: r.user,
        })),
        ratingBreakdown: breakdown,
        related: related.map(serializeProductListItem),
      },
    });
  }),
);

router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const categories = await prisma.category.findMany({
      where: { active: true },
      include: { children: { where: { active: true } }, _count: { select: { products: true } } },
      orderBy: { position: 'asc' },
    });
    res.json({ success: true, data: categories });
  }),
);

router.get(
  '/categories/:slug',
  asyncHandler(async (req, res) => {
    const category = await prisma.category.findFirst({
      where: { OR: [{ slug: req.params.slug }, { id: req.params.slug }], active: true },
      include: { children: { where: { active: true } } },
    });
    if (!category) throw notFound('Category not found');
    res.json({ success: true, data: category });
  }),
);

router.get(
  '/brands',
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await prisma.brand.findMany({ where: { active: true }, orderBy: { name: 'asc' } }) });
  }),
);

router.get(
  '/attributes',
  asyncHandler(async (_req, res) => {
    const attributes = await prisma.attribute.findMany({ include: { values: true }, orderBy: { name: 'asc' } });
    res.json({
      success: true,
      data: attributes.map((a) => ({ id: a.id, name: a.name, values: a.values.map((v) => v.value) })),
    });
  }),
);

export default router;
