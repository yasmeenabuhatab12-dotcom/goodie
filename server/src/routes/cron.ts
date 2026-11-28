import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../lib/errors.js';
import { refreshDemo } from '../demo/refresh.js';
import { expireCardReservations } from '../jobs/expireCardReservations.js';

/**
 * Scheduled jobs, called by Vercel Cron (see vercel.json).
 * Vercel sends "Authorization: Bearer $CRON_SECRET" when CRON_SECRET is set on the project.
 */
export const cronRouter = Router();

cronRouter.use((req, _res, next) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) return next(new ApiError(503, 'CRON_NOT_CONFIGURED', 'CRON_SECRET is not set'));
  if (req.headers.authorization !== `Bearer ${secret}`) return next(new ApiError(401, 'UNAUTHORIZED', 'Invalid cron secret'));
  next();
});

cronRouter.get('/daily', async (_req, res, next) => {
  try {
    const demo = await refreshDemo(prisma);
    const expiredCardHolds = await expireCardReservations();
    res.json({ ok: true, demo, expiredCardHolds });
  } catch (e) { next(e); }
});
