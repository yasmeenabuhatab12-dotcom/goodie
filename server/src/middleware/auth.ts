import type { Request, Response, NextFunction } from 'express';
import type { Role } from '@prisma/client';
import { verifyToken } from '../lib/jwt.js';
import { forbidden, unauthorized } from '../lib/errors.js';

declare global {
  namespace Express {
    interface Request { user?: { id: string; role: Role } }
  }
}

/** Attach req.user if a valid Bearer token is present; never fails. */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) {
    try {
      const p = verifyToken(h.slice(7));
      req.user = { id: p.sub, role: p.role };
    } catch { /* ignore */ }
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return next(unauthorized());
  try {
    const p = verifyToken(h.slice(7));
    req.user = { id: p.sub, role: p.role };
    next();
  } catch {
    next(unauthorized('Your session has expired, please log in again'));
  }
}

export const requireRole = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user) return next(unauthorized());
  if (!roles.includes(req.user.role)) return next(forbidden());
  next();
};
