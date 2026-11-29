import { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { HttpError, notFound } from '../lib/errors.js';

export const notFoundHandler = (req, _res, next) => next(notFound(`Route ${req.method} ${req.path} not found`));

export const audit = (action, entity, entityId, meta) => async (req) => {
  try {
    await prismaAudit({ userId: req.user?.id, action, entity, entityId, meta: meta ?? null });
  } catch {
    // Auditing must never break the request.
  }
};

let prismaAudit = async () => {};
export const setAuditWriter = (writer) => {
  prismaAudit = writer;
};

export const errorHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ success: false, message: err.message, errors: err.details ?? null });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json({ success: false, message: 'A record with that unique value already exists.' });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ success: false, message: 'Record not found.' });
    }
    if (err.code === 'P2003') {
      return res.status(400).json({ success: false, message: 'Related record not found.' });
    }
  }

  if (err?.name === 'ZodError') {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: err.flatten() });
  }

  console.error(err);

  return res.status(500).json({
    success: false,
    message: env.nodeEnv === 'development' ? err.message : 'Internal server error',
  });
};
