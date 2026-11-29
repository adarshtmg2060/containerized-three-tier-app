import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { asyncHandler } from '../../lib/errors.js';
import { roundMoney, toNumber } from '../../lib/utils.js';

const router = Router();

const startOfToday = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
};

const startOfMonth = () => {
  const date = startOfToday();
  date.setDate(1);
  return date;
};

router.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const revenueStatus = { status: { notIn: ['CANCELLED', 'REFUNDED'] } };

    const [
      revenueAgg,
      totalOrders,
      totalCustomers,
      totalProducts,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      todaySales,
      monthSales,
      recentOrders,
      bestSelling,
      lowStock,
    ] = await Promise.all([
      prisma.order.aggregate({ where: revenueStatus, _sum: { total: true } }),
      prisma.order.count(),
      prisma.user.count({ where: { role: 'USER' } }),
      prisma.product.count(),
      prisma.order.count({ where: { status: 'PENDING' } }),
      prisma.order.count({ where: { status: 'DELIVERED' } }),
      prisma.order.count({ where: { status: 'CANCELLED' } }),
      prisma.order.aggregate({ where: { ...revenueStatus, createdAt: { gte: startOfToday() } }, _sum: { total: true } }),
      prisma.order.aggregate({ where: { ...revenueStatus, createdAt: { gte: startOfMonth() } }, _sum: { total: true } }),
      prisma.order.findMany({ include: { items: true }, orderBy: { createdAt: 'desc' }, take: 6 }),
      prisma.orderItem.groupBy({
        by: ['productId', 'name'],
        _sum: { quantity: true, total: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 6,
      }),
      prisma.variant.findMany({
        where: { stock: { lte: 5 }, active: true },
        include: { product: { select: { name: true, slug: true } } },
        orderBy: { stock: 'asc' },
        take: 10,
      }),
    ]);

    const sevenDaysAgo = startOfToday();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const rawSales = await prisma.$queryRaw`
      SELECT DATE(createdAt) AS date, COUNT(*) AS orders, CAST(SUM(total) AS DECIMAL(12,2)) AS revenue
      FROM orders
      WHERE createdAt >= ${sevenDaysAgo}
      GROUP BY DATE(createdAt)
      ORDER BY date ASC
    `;

    const salesChart = rawSales.map((row) => ({
      date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date),
      orders: Number(row.orders),
      revenue: toNumber(row.revenue),
    }));

    const revenue = toNumber(revenueAgg._sum.total);
    const countForAov = await prisma.order.count({ where: revenueStatus });

    res.json({
      success: true,
      data: {
        stats: {
          totalRevenue: revenue,
          totalOrders,
          totalCustomers,
          totalProducts,
          pendingOrders,
          completedOrders,
          cancelledOrders,
          todaySales: toNumber(todaySales._sum.total),
          monthlySales: toNumber(monthSales._sum.total),
          averageOrderValue: countForAov ? roundMoney(revenue / countForAov) : 0,
        },
        salesChart,
        bestSelling: bestSelling.map((item) => ({
          productId: item.productId,
          name: item.name,
          unitsSold: item._sum.quantity,
          revenue: toNumber(item._sum.total),
        })),
        recentOrders: recentOrders.map((order) => ({
          id: order.id,
          number: order.number,
          status: order.status,
          total: toNumber(order.total),
          createdAt: order.createdAt,
          itemCount: order.items.length,
        })),
        lowStock: lowStock.map((variant) => ({
          id: variant.id,
          sku: variant.sku,
          stock: variant.stock,
          productName: variant.product.name,
          productSlug: variant.product.slug,
        })),
      },
    });
  }),
);

export default router;
