import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { notFound } from '../lib/errors.js';
import { publicVendor, serializeBag } from '../lib/serialize.js';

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
    res.json({ vendor: publicVendor(v), bags: bags.map((b) => serializeBag({ ...b, vendor: v })), stats: { bagsRescued: collected } });
  } catch (e) { next(e); }
});
