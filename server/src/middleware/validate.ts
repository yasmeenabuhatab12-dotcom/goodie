import type { Request, Response, NextFunction } from 'express';
import type { ZodSchema } from 'zod';
import { badRequest } from '../lib/errors.js';

export const validate = (schema: ZodSchema, where: 'body' | 'query' = 'body') =>
  (req: Request, _res: Response, next: NextFunction) => {
    const r = schema.safeParse(req[where]);
    if (!r.success) {
      const fields = r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      const first = fields[0];
      return next(badRequest('VALIDATION_ERROR', first ? `${first.field}: ${first.message}` : 'Invalid input', fields));
    }
    (req as any)[where === 'body' ? 'body' : 'validQuery'] = r.data;
    next();
  };
