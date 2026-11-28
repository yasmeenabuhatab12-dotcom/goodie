import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

export const statsRouter = Router();

/** Kg of CO2e avoided per rescued bag (common industry estimate for one meal-sized bag). */
export const CO2E_PER_BAG_KG = 2.5;

/** Public impact numbers for the home page — all computed from real collected orders. */
statsRouter.get('/impact', async (_req, res, next) => {
  try {
    const [collected, shops] = await Promise.all([
      prisma.order.findMany({ where: { status: 'COLLECTED' }, select: { quantity: true, total: true, bag: { select: { originalValue: true } } } }),
      prisma.vendor.count({ where: { status: 'APPROVED' } }),
    ]);
    const bagsRescued = collected.reduce((a, o) => a + o.quantity, 0);
    const moneySaved = collected.reduce((a, o) => a + (o.bag.originalValue * o.quantity - o.total), 0); // fils
    res.set('Cache-Control', 'public, max-age=60, s-maxage=300');
    res.json({ bagsRescued, moneySaved, co2eKg: Math.round(bagsRescued * CO2E_PER_BAG_KG), partnerShops: shops });
  } catch (e) { next(e); }
});
