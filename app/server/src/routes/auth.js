import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { prisma } from '../lib/prisma.js';
import { asyncHandler, badRequest, conflict, unauthorized } from '../lib/errors.js';
import { protect, signToken } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { loginSchema, registerSchema, changePasswordSchema } from '../validators/index.js';
import { serializeUser } from '../lib/serialize.js';
import { mergeGuestCart } from '../services/cart.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts, please try again later.' },
});

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, phone } = req.body;
    const exists = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (exists) throw conflict('An account with that email already exists');

    const user = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        passwordHash: await bcrypt.hash(password, 12),
        phone: phone ?? null,
      },
    });

    res.status(201).json({
      success: true,
      message: 'Account created',
      data: { token: signToken(user), user: serializeUser(user) },
    });
  }),
);

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
      throw unauthorized('Invalid email or password');
    }

    await mergeGuestCart({ userId: user.id, sessionId: req.body.sessionId });

    res.json({
      success: true,
      message: 'Logged in',
      data: { token: signToken(user), user: serializeUser(user) },
    });
  }),
);

router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: { user: serializeUser(req.user) } });
  }),
);

router.post(
  '/change-password',
  protect,
  validate(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
      throw badRequest('Current password is incorrect');
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(req.body.newPassword, 12) },
    });
    res.json({ success: true, message: 'Password updated' });
  }),
);

router.post('/logout', (_req, res) => res.json({ success: true, message: 'Logged out' }));

export default router;
