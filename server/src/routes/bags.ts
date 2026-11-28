import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { validate } from '../middleware/validate.js';
import { notFound } from '../lib/errors.js';
import { serializeBag } from '../lib/serialize.js';
import { AMMAN_CENTRE } from '../lib/geo.js';
import { RESERVATION_CUTOFF_MS } from '../lib/time.js';
import { zCategory, zNeighbourhood } from '../lib/enums.js';
import { withRatings } from '../lib/ratings.js';

export const bagsRouter = Router();

const listQuery = z.object({
  neighbourhood: zNeighbourhood.optional(),
  category: zCategory.optional(),
  availableNow: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

/** Public: bags from approved vendors whose pickup window has not ended. */
bagsRouter.get('/', validate(listQuery, 'query'), async (req, res, next) => {
  try {
    const q = (req as any).validQuery as z.infer<typeof listQuery>;
    const now = new Date();
    const where: Prisma.BagWhereInput = {
      isActive: true,
      pickupEnd: { gt: q.availableNow ? new Date(now.getTime() + RESERVATION_CUTOFF_MS) : now },
      vendor: { status: 'APPROVED', ...(q.neighbourhood && { neighbourhood: q.neighbourhood }) },
      ...(q.category && { category: q.category }),
      ...(q.availableNow && { quantityLeft: { gt: 0 } }),
    };
    const bags = await prisma.bag.findMany({ where, include: { vendor: true }, orderBy: { pickupStart: 'asc' } });
    const from = q.lat != null && q.lng != null ? { lat: q.lat, lng: q.lng } : AMMAN_CENTRE;
    const out = bags.map((b) => serializeBag(b, from, now));
    // Reservable bags first, then nearest
    out.sort((a, b) => Number(b.canReserve) - Number(a.canReserve) || (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    res.json({ bags: await withRatings(out) });
  } catch (e) { next(e); }
});

bagsRouter.get('/:id', validate(listQuery.pick({ lat: true, lng: true }), 'query'), async (req, res, next) => {
  try {
    const q = (req as any).validQuery as { lat?: number; lng?: number };
    const bag = await prisma.bag.findUnique({ where: { id: String(req.params.id) }, include: { vendor: true } });
    if (!bag || bag.vendor.status !== 'APPROVED') throw notFound('BAG_NOT_FOUND', 'This bag is no longer available');
    const from = q.lat != null && q.lng != null ? { lat: q.lat, lng: q.lng } : AMMAN_CENTRE;
    const [out] = await withRatings([serializeBag(bag, from)]);
    res.json({ bag: out });
  } catch (e) { next(e); }
});
