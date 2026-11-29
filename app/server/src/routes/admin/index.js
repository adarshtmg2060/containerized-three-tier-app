import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { adminGuard } from '../../middlewares/auth.js';
import { setAuditWriter } from '../../middlewares/error.js';
import dashboard from './dashboard.js';
import products from './products.js';
import catalog from './catalog.js';
import orders from './orders.js';
import promotions from './promotions.js';
import users from './users.js';
import reviews from './reviews.js';
import reports from './reports.js';

setAuditWriter((data) => prisma.auditLog.create({ data }));

const router = Router();
router.use(adminGuard);

const sanitize = (body) => {
  if (!body || typeof body !== 'object') return null;
  return Object.fromEntries(
    Object.entries(body).filter(([key]) => !/password|secret|token/i.test(key)),
  );
};

router.use((req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  res.on('finish', () => {
    if (res.statusCode >= 400) return;
    prisma.auditLog
      .create({
        data: {
          userId: req.user?.id ?? null,
          action: req.method,
          entity: req.originalUrl.split('?')[0],
          meta: sanitize(req.body),
        },
      })
      .catch(() => {});
  });
  next();
});

router.use(dashboard);
router.use(products);
router.use(catalog);
router.use(orders);
router.use(promotions);
router.use(users);
router.use(reviews);
router.use(reports);

export default router;
