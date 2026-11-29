import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { asyncHandler, forbidden, unauthorized } from '../lib/errors.js';

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  avatar: true,
  role: true,
  active: true,
  createdAt: true,
};

export const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

const readToken = (req) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
};

const loadUser = async (token) => {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: publicUserSelect });
    return user?.active ? user : null;
  } catch {
    return null;
  }
};

export const protect = asyncHandler(async (req, _res, next) => {
  const user = await loadUser(readToken(req));
  if (!user) throw unauthorized();
  req.user = user;
  next();
});

export const optionalAuth = asyncHandler(async (req, _res, next) => {
  req.user = await loadUser(readToken(req));
  next();
});

export const adminOnly = (req, _res, next) => {
  if (req.user?.role !== 'ADMIN') return next(forbidden());
  next();
};

export const adminGuard = [protect, adminOnly];
