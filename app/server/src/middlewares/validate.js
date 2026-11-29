import { badRequest } from '../lib/errors.js';

export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    return next(badRequest('Validation failed', result.error.flatten()));
  }
  req[source] = result.data;
  next();
};
