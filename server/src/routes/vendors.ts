import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { notFound } from '../lib/errors.js';
import { publicVendor, serializeBag } from '../lib/serialize.js';
import { vendorRatings } from '../lib/ratings.js';

export const vendorsRouter = Router();

/** Public shop page: approved vendor + its bags that haven't ended yet. */
vendorsRouter.get('/:id', async (req, res, next) => {
  try {
    const v = await prisma.vendor.findUnique({ where: { id: String(req.params.id) } });
    if (!v || v.status !== 'APPROVED') throw notFound('VENDOR_NOT_FOUND', 'This shop is not available');
    const bags = await prisma.bag.findMany({
      where: { vendorId: v.id, isActive: true, pickupEnd: { gt: new Date() } },
      orderBy: { pickupStart: 'asc' },
    });
    const collected = await prisma.order.count({ where: { status: 'COLLECTED', bag: { vendorId: v.id } } });
    const rating = (await vendorRatings([v.id])).get(v.id) ?? { ratingAvg: null, ratingCount: 0 };
    const reviews = await prisma.review.findMany({ where: { vendorId: v.id, comment: { not: null } }, orderBy: { createdAt: 'desc' }, take: 5, include: { order: { include: { customer: true } } } });
    const vendor = { ...publicVendor(v), ...rating };
    res.json({
      vendor, bags: bags.map((b) => ({ ...serializeBag({ ...b, vendor: v }), vendor })), stats: { bagsRescued: collected },
      reviews: reviews.map((r) => ({ rating: r.rating, comment: r.comment, createdAt: r.createdAt, by: r.order.customer.name.split(' ')[0] })),
    });
  } catch (e) { next(e); }
});
