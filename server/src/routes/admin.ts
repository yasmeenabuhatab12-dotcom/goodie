import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notFound } from '../lib/errors.js';
import { publicVendor, serializeBag } from '../lib/serialize.js';
import { vendorRatings } from '../lib/ratings.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/vendors', validate(z.object({ status: z.enum(['PENDING', 'APPROVED', 'SUSPENDED']).optional() }), 'query'), async (req, res, next) => {
  try {
    const { status } = (req as any).validQuery;
    const vendors = await prisma.vendor.findMany({
      where: status ? { status } : {}, include: { user: true }, orderBy: { createdAt: 'desc' },
    });
    res.json({
      vendors: vendors.map((v) => ({ ...publicVendor(v), createdAt: v.createdAt, owner: { name: v.user.name, phone: v.user.phone, email: v.user.email } })),
    });
  } catch (e) { next(e); }
});

/** Counts per status, for the tab badges. */
adminRouter.get('/vendors/counts', async (_req, res, next) => {
  try {
    const rows = await prisma.vendor.groupBy({ by: ['status'], _count: { _all: true } });
    const counts = { PENDING: 0, APPROVED: 0, SUSPENDED: 0 } as Record<string, number>;
    for (const r of rows) counts[r.status] = r._count._all;
    res.json({ counts });
  } catch (e) { next(e); }
});

/** Full review page for one vendor: profile, owner contact, stats, recent bags. */
adminRouter.get('/vendors/:id', async (req, res, next) => {
  try {
    const v = await prisma.vendor.findUnique({ where: { id: String(req.params.id) }, include: { user: true } });
    if (!v) throw notFound('VENDOR_NOT_FOUND', 'Vendor not found');
    const [bagsTotal, bagsActive, byStatus, recentBags] = await Promise.all([
      prisma.bag.count({ where: { vendorId: v.id } }),
      prisma.bag.count({ where: { vendorId: v.id, isActive: true, pickupEnd: { gt: new Date() } } }),
      prisma.order.groupBy({ by: ['status'], where: { bag: { vendorId: v.id } }, _count: { _all: true }, _sum: { total: true } }),
      prisma.bag.findMany({ where: { vendorId: v.id }, orderBy: { createdAt: 'desc' }, take: 10 }),
    ]);
    const rating = (await vendorRatings([v.id])).get(v.id) ?? { ratingAvg: null, ratingCount: 0 };
    const reviews = await prisma.review.findMany({ where: { vendorId: v.id }, orderBy: { createdAt: 'desc' }, take: 10, include: { order: { include: { customer: true } } } });
    const orders = Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])) as Record<string, number>;
    const collectedRevenue = byStatus.find((r) => r.status === 'COLLECTED')?._sum.total ?? 0;
    const finished = (orders.COLLECTED ?? 0) + (orders.NO_SHOW ?? 0);
    res.json({
      vendor: {
        ...publicVendor(v), ...rating, createdAt: v.createdAt,
        owner: { name: v.user.name, phone: v.user.phone, email: v.user.email, joinedAt: v.user.createdAt },
      },
      stats: {
        bagsTotal, bagsActive,
        ordersTotal: byStatus.reduce((a, r) => a + r._count._all, 0),
        collected: orders.COLLECTED ?? 0, noShow: orders.NO_SHOW ?? 0, cancelled: orders.CANCELLED ?? 0,
        reserved: (orders.RESERVED ?? 0) + (orders.PAID ?? 0),
        noShowRate: finished ? Math.round(((orders.NO_SHOW ?? 0) / finished) * 100) : null,
        collectedRevenue, // fils
      },
      recentBags: recentBags.map((b) => serializeBag(b)),
      reviews: reviews.map((r) => ({ rating: r.rating, comment: r.comment, createdAt: r.createdAt, by: r.order.customer.name })),
    });
  } catch (e) { next(e); }
});

adminRouter.patch('/vendors/:id/status', validate(z.object({ status: z.enum(['PENDING', 'APPROVED', 'SUSPENDED']) })), async (req, res, next) => {
  try {
    const v = await prisma.vendor.findUnique({ where: { id: String(req.params.id) } });
    if (!v) throw notFound('VENDOR_NOT_FOUND', 'Vendor not found');
    const updated = await prisma.vendor.update({ where: { id: v.id }, data: { status: req.body.status } });
    res.json({ vendor: publicVendor(updated) });
  } catch (e) { next(e); }
});
