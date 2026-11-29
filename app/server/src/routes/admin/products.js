import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { asyncHandler, badRequest, notFound } from '../../lib/errors.js';
import { validate } from '../../middlewares/validate.js';
import { listQuerySchema, productSchema, stockAdjustSchema, attributeSchema, attributeValueSchema } from '../../validators/index.js';
import { slugify, buildPagination } from '../../lib/utils.js';
import { serializeProductListItem, serializeVariant } from '../../lib/serialize.js';

const router = Router();

const adminProductInclude = {
  category: true,
  brand: true,
  images: { orderBy: { position: 'asc' } },
  variants: {
    include: { attributeValues: { include: { attributeValue: { include: { attribute: true } } } } },
  },
  reviews: { select: { rating: true } },
  _count: { select: { reviews: true, orderItems: true } },
};

const uniqueSlug = async (name, excludeId) => {
  const base = slugify(name) || `product-${Date.now()}`;
  let slug = base;
  let counter = 1;
  while (
    await prisma.product.findFirst({ where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: { id: true } })
  ) {
    slug = `${base}-${counter++}`;
  }
  return slug;
};

const variantCreateData = (variant) => ({
  sku: variant.sku,
  barcode: variant.barcode ?? null,
  price: variant.price,
  compareAtPrice: variant.compareAtPrice ?? null,
  stock: variant.stock ?? 0,
  image: variant.image ?? null,
  active: variant.active ?? true,
  attributeValues: {
    create: (variant.attributeValueIds ?? []).map((id) => ({ attributeValue: { connect: { id } } })),
  },
});

router.get(
  '/products',
  validate(listQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { page, limit, search, status } = req.query;
    const where = {
      ...(search ? { OR: [{ name: { contains: search } }, { slug: { contains: search } }] } : {}),
      ...(status ? { status } : {}),
    };
    const [products, total] = await Promise.all([
      prisma.product.findMany({ where, include: adminProductInclude, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.product.count({ where }),
    ]);
    res.json({ success: true, data: products.map(serializeProductListItem), pagination: buildPagination(page, limit, total) });
  }),
);

router.get(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findFirst({
      where: { OR: [{ id: req.params.id }, { slug: req.params.id }] },
      include: adminProductInclude,
    });
    if (!product) throw notFound('Product not found');
    res.json({ success: true, data: { ...serializeProductListItem(product), seoTitle: product.seoTitle, seoDescription: product.seoDescription, reviewCount: product._count.reviews, orderCount: product._count.orderItems } });
  }),
);

router.post(
  '/products',
  validate(productSchema),
  asyncHandler(async (req, res) => {
    const body = req.body;
    const product = await prisma.product.create({
      data: {
        name: body.name,
        slug: await uniqueSlug(body.name),
        description: body.description,
        shortDescription: body.shortDescription ?? null,
        categoryId: body.categoryId || null,
        brandId: body.brandId || null,
        status: body.status,
        featured: body.featured,
        seoTitle: body.seoTitle ?? null,
        seoDescription: body.seoDescription ?? null,
        images: { create: body.images.map((url, index) => ({ url, position: index })) },
        variants: { create: body.variants.map(variantCreateData) },
      },
      include: adminProductInclude,
    });
    res.status(201).json({ success: true, message: 'Product created', data: serializeProductListItem(product) });
  }),
);

router.put(
  '/products/:id',
  validate(productSchema),
  asyncHandler(async (req, res) => {
    const body = req.body;
    const existing = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound('Product not found');

    const product = await prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id: existing.id },
        data: {
          name: body.name,
          slug: body.name === existing.name ? existing.slug : await uniqueSlug(body.name, existing.id),
          description: body.description,
          shortDescription: body.shortDescription ?? null,
          categoryId: body.categoryId || null,
          brandId: body.brandId || null,
          status: body.status,
          featured: body.featured,
          seoTitle: body.seoTitle ?? null,
          seoDescription: body.seoDescription ?? null,
        },
      });

      await tx.productImage.deleteMany({ where: { productId: existing.id } });
      if (body.images.length) {
        await tx.productImage.createMany({
          data: body.images.map((url, index) => ({ productId: existing.id, url, position: index })),
        });
      }

      const keepIds = body.variants.map((v) => v.id).filter(Boolean);
      const removable = await tx.variant.findMany({
        where: { productId: existing.id, id: { notIn: keepIds } },
        include: { _count: { select: { orderItems: true, cartItems: true } } },
      });
      for (const variant of removable) {
        if (variant._count.orderItems === 0 && variant._count.cartItems === 0) {
          await tx.variant.delete({ where: { id: variant.id } });
        } else {
          await tx.variant.update({ where: { id: variant.id }, data: { active: false } });
        }
      }

      for (const variant of body.variants) {
        if (variant.id) {
          await tx.variant.update({
            where: { id: variant.id },
            data: {
              sku: variant.sku,
              barcode: variant.barcode ?? null,
              price: variant.price,
              compareAtPrice: variant.compareAtPrice ?? null,
              stock: variant.stock ?? 0,
              image: variant.image ?? null,
              active: variant.active ?? true,
            },
          });
          await tx.variantAttributeValue.deleteMany({ where: { variantId: variant.id } });
          if (variant.attributeValueIds?.length) {
            await tx.variantAttributeValue.createMany({
              data: variant.attributeValueIds.map((id) => ({ variantId: variant.id, attributeValueId: id })),
            });
          }
        } else {
          await tx.variant.create({ data: { productId: existing.id, ...variantCreateData(variant) } });
        }
      }

      return tx.product.findUnique({ where: { id: updated.id }, include: adminProductInclude });
    });

    res.json({ success: true, message: 'Product updated', data: serializeProductListItem(product) });
  }),
);

router.patch(
  '/products/:id/toggle',
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!product) throw notFound('Product not found');
    const field = req.body.field === 'status' ? 'status' : 'featured';
    const value = field === 'status' ? (product.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE') : !product.featured;
    await prisma.product.update({ where: { id: product.id }, data: { [field]: value } });
    const updated = await prisma.product.findUnique({ where: { id: product.id }, include: adminProductInclude });
    res.json({ success: true, data: serializeProductListItem(updated) });
  }),
);

router.delete(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({ where: { id: req.params.id }, include: { _count: { select: { orderItems: true } } } });
    if (!product) throw notFound('Product not found');
    if (product._count.orderItems > 0) {
      await prisma.product.update({ where: { id: product.id }, data: { status: 'INACTIVE' } });
      return res.json({ success: true, message: 'Product has orders; it was set to inactive instead of deleted' });
    }
    await prisma.product.delete({ where: { id: product.id } });
    res.json({ success: true, message: 'Product deleted' });
  }),
);

router.post(
  '/variants/:id/stock',
  validate(stockAdjustSchema),
  asyncHandler(async (req, res) => {
    const { quantity, type, reason } = req.body;
    const variant = await prisma.variant.findUnique({ where: { id: req.params.id } });
    if (!variant) throw notFound('Variant not found');

    let data;
    if (type === 'IN') data = { stock: { increment: quantity } };
    else if (type === 'OUT') data = { stock: { decrement: quantity } };
    else data = { stock: quantity };

    const [updated] = await prisma.$transaction([
      prisma.variant.update({ where: { id: variant.id }, data }),
      prisma.stockMovement.create({ data: { variantId: variant.id, type, quantity, reason } }),
    ]);
    if (updated.stock < 0) throw badRequest('Stock cannot be negative');
    res.json({ success: true, data: serializeVariant(updated) });
  }),
);

router.get(
  '/inventory',
  asyncHandler(async (_req, res) => {
    const variants = await prisma.variant.findMany({
      include: { product: { select: { name: true, slug: true } } },
      orderBy: { stock: 'asc' },
    });
    res.json({ success: true, data: variants.map((v) => ({ ...serializeVariant(v), productName: v.product.name, productSlug: v.product.slug })) });
  }),
);

router.get(
  '/inventory/history',
  asyncHandler(async (req, res) => {
    const movements = await prisma.stockMovement.findMany({
      include: { variant: { include: { product: { select: { name: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({
      success: true,
      data: movements.map((m) => ({
        id: m.id,
        type: m.type,
        quantity: m.quantity,
        reason: m.reason,
        createdAt: m.createdAt,
        sku: m.variant.sku,
        productName: m.variant.product.name,
      })),
    });
  }),
);

router.get(
  '/attributes',
  asyncHandler(async (_req, res) => {
    const attributes = await prisma.attribute.findMany({ include: { values: true }, orderBy: { name: 'asc' } });
    res.json({ success: true, data: attributes });
  }),
);

router.post(
  '/attributes',
  validate(attributeSchema),
  asyncHandler(async (req, res) => {
    const attribute = await prisma.attribute.create({
      data: {
        name: req.body.name,
        values: { create: req.body.values.map((value) => ({ value })) },
      },
      include: { values: true },
    });
    res.status(201).json({ success: true, data: attribute });
  }),
);

router.post(
  '/attributes/:id/values',
  validate(attributeValueSchema),
  asyncHandler(async (req, res) => {
    const value = await prisma.attributeValue.create({
      data: { attributeId: req.params.id, value: req.body.value },
    });
    res.status(201).json({ success: true, data: value });
  }),
);

export default router;
