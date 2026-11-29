import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { asyncHandler, badRequest } from '../../lib/errors.js';
import { toNumber, roundMoney } from '../../lib/utils.js';
import { toCsv } from '../../lib/csv.js';

const router = Router();

const dateRange = (req) => {
  const to = req.query.to ? new Date(String(req.query.to)) : new Date();
  const from = req.query.from
    ? new Date(String(req.query.from))
    : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
  from.setHours(0, 0, 0, 0);
  to.setHours(23, 59, 59, 999);
  return { from, to };
};

router.get(
  '/reports/sales',
  asyncHandler(async (req, res) => {
    const { from, to } = dateRange(req);
    const rows = await prisma.$queryRaw`
      SELECT DATE(createdAt) AS date, COUNT(*) AS orders, CAST(SUM(total) AS DECIMAL(12,2)) AS revenue,
             CAST(SUM(tax) AS DECIMAL(12,2)) AS tax, CAST(SUM(shipping) AS DECIMAL(12,2)) AS shipping
      FROM orders
      WHERE createdAt BETWEEN ${from} AND ${to} AND status NOT IN ('CANCELLED','REFUNDED')
      GROUP BY DATE(createdAt)
      ORDER BY date ASC
    `;
    res.json({
      success: true,
      data: rows.map((row) => ({
        date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date),
        orders: Number(row.orders),
        revenue: toNumber(row.revenue),
        tax: toNumber(row.tax),
        shipping: toNumber(row.shipping),
      })),
      range: { from, to },
    });
  }),
);

router.get(
  '/reports/products',
  asyncHandler(async (req, res) => {
    const { from, to } = dateRange(req);
    const grouped = await prisma.orderItem.groupBy({
      by: ['productId', 'name', 'sku'],
      where: { order: { createdAt: { gte: from, lte: to }, status: { notIn: ['CANCELLED', 'REFUNDED'] } } },
      _sum: { quantity: true, total: true },
      orderBy: { _sum: { quantity: 'desc' } },
    });
    res.json({
      success: true,
      data: grouped.map((row) => ({
        productId: row.productId,
        name: row.name,
        sku: row.sku,
        unitsSold: row._sum.quantity,
        revenue: toNumber(row._sum.total),
      })),
    });
  }),
);

router.get(
  '/reports/inventory',
  asyncHandler(async (_req, res) => {
    const variants = await prisma.variant.findMany({
      include: { product: { select: { name: true, slug: true } } },
      orderBy: { stock: 'asc' },
    });
    const inventoryValue = roundMoney(
      variants.reduce((sum, variant) => sum + toNumber(variant.price) * variant.stock, 0),
    );
    res.json({
      success: true,
      data: {
        inventoryValue,
        totalVariants: variants.length,
        outOfStock: variants.filter((v) => v.stock === 0).length,
        lowStock: variants.filter((v) => v.stock > 0 && v.stock <= 5).length,
        items: variants.map((variant) => ({
          sku: variant.sku,
          productName: variant.product.name,
          stock: variant.stock,
          price: toNumber(variant.price),
          value: roundMoney(toNumber(variant.price) * variant.stock),
        })),
      },
    });
  }),
);

router.get(
  '/reports/customers',
  asyncHandler(async (_req, res) => {
    const grouped = await prisma.order.groupBy({
      by: ['userId'],
      where: { userId: { not: null }, status: { notIn: ['CANCELLED', 'REFUNDED'] } },
      _sum: { total: true },
      _count: { id: true },
      orderBy: { _sum: { total: 'desc' } },
      take: 50,
    });
    const users = await prisma.user.findMany({
      where: { id: { in: grouped.map((g) => g.userId) } },
      select: { id: true, name: true, email: true, createdAt: true },
    });
    const byId = new Map(users.map((user) => [user.id, user]));
    res.json({
      success: true,
      data: grouped.map((row) => ({
        user: byId.get(row.userId) ?? null,
        orders: row._count.id,
        totalSpent: toNumber(row._sum.total),
      })),
    });
  }),
);

router.get(
  '/reports/tax-shipping',
  asyncHandler(async (req, res) => {
    const { from, to } = dateRange(req);
    const aggregate = await prisma.order.aggregate({
      where: { createdAt: { gte: from, lte: to }, status: { notIn: ['CANCELLED', 'REFUNDED'] } },
      _sum: { tax: true, shipping: true, discount: true, total: true },
    });
    res.json({
      success: true,
      data: {
        taxCollected: toNumber(aggregate._sum.tax),
        shippingCollected: toNumber(aggregate._sum.shipping),
        discountsGiven: toNumber(aggregate._sum.discount),
        netRevenue: toNumber(aggregate._sum.total),
      },
    });
  }),
);

router.get(
  '/reports/coupons',
  asyncHandler(async (_req, res) => {
    const [coupons, usage] = await Promise.all([
      prisma.coupon.findMany({ orderBy: { usedCount: 'desc' } }),
      prisma.order.groupBy({ by: ['couponCode'], where: { couponCode: { not: null } }, _count: { id: true }, _sum: { discount: true } }),
    ]);
    res.json({
      success: true,
      data: {
        coupons: coupons.map((coupon) => ({
          code: coupon.code,
          type: coupon.type,
          value: toNumber(coupon.value),
          usageLimit: coupon.usageLimit,
          usedCount: coupon.usedCount,
          active: coupon.active,
          expiresAt: coupon.expiresAt,
        })),
        usage: usage.map((row) => ({ code: row.couponCode, orders: row._count.id, discountGiven: toNumber(row._sum.discount) })),
      },
    });
  }),
);

const exportColumns = {
  orders: [
    { key: 'number', label: 'Order Number' },
    { key: 'status', label: 'Status' },
    { key: 'total', label: 'Total' },
    { key: 'createdAt', label: 'Date' },
  ],
  products: [
    { key: 'name', label: 'Product' },
    { key: 'sku', label: 'SKU' },
    { key: 'unitsSold', label: 'Units Sold' },
    { key: 'revenue', label: 'Revenue' },
  ],
  customers: [
    { key: 'name', label: 'Name' },
    { key: 'email', label: 'Email' },
    { key: 'orders', label: 'Orders' },
    { key: 'totalSpent', label: 'Total Spent' },
  ],
};

router.get(
  '/reports/export',
  asyncHandler(async (req, res) => {
    const type = String(req.query.type ?? 'orders');
    if (!exportColumns[type]) throw badRequest('Unknown export type');
    const { from, to } = dateRange(req);

    let rows;
    if (type === 'orders') {
      const orders = await prisma.order.findMany({ where: { createdAt: { gte: from, lte: to } }, orderBy: { createdAt: 'desc' } });
      rows = orders.map((order) => ({ number: order.number, status: order.status, total: toNumber(order.total), createdAt: order.createdAt.toISOString() }));
    } else if (type === 'products') {
      const grouped = await prisma.orderItem.groupBy({
        by: ['name', 'sku'],
        where: { order: { createdAt: { gte: from, lte: to } } },
        _sum: { quantity: true, total: true },
      });
      rows = grouped.map((row) => ({ name: row.name, sku: row.sku, unitsSold: row._sum.quantity, revenue: toNumber(row._sum.total) }));
    } else {
      const grouped = await prisma.order.groupBy({
        by: ['userId'],
        where: { userId: { not: null }, createdAt: { gte: from, lte: to } },
        _count: { id: true },
        _sum: { total: true },
      });
      const users = await prisma.user.findMany({ where: { id: { in: grouped.map((g) => g.userId) } }, select: { id: true, name: true, email: true } });
      const byId = new Map(users.map((user) => [user.id, user]));
      rows = grouped.map((row) => ({
        name: byId.get(row.userId)?.name ?? '',
        email: byId.get(row.userId)?.email ?? '',
        orders: row._count.id,
        totalSpent: toNumber(row._sum.total),
      }));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${type}-${Date.now()}.csv"`);
    res.send(toCsv(rows, exportColumns[type]));
  }),
);

export default router;
