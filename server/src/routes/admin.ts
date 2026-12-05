import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notFound } from '../lib/errors.js';
import { ownerVendor, serializeBag } from '../lib/serialize.js';
import { badRequest } from '../lib/errors.js';
import { sendEmail, shopNameFor } from '../lib/email.js';
import { vendorRatings } from '../lib/ratings.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('ADMIN'));

const STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'] as const;

const adminVendor = (v: Awaited<ReturnType<typeof prisma.vendor.findUniqueOrThrow>> & { user: { name: string; phone: string; email: string | null } }) => ({
  ...ownerVendor(v), createdAt: v.createdAt, changedAfterApprovalAt: v.changedAfterApprovalAt,
  owner: { name: v.user.name, phone: v.user.phone, email: v.user.email },
});

adminRouter.get('/vendors', validate(z.object({ status: z.enum(STATUSES).optional() }), 'query'), async (req, res, next) => {
  try {
    const { status } = (req as any).validQuery;
    const vendors = await prisma.vendor.findMany({
      where: status ? { status } : {}, include: { user: true },
      // Oldest application first, so nobody waits longest; approved shops with fresh changes on top.
      orderBy: status === 'PENDING' ? [{ submittedAt: 'asc' }]
        : status === 'APPROVED' ? [{ changedAfterApprovalAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }]
        : [{ createdAt: 'desc' }],
    });
    res.json({ vendors: vendors.map(adminVendor) });
  } catch (e) { next(e); }
});

/** Counts per status for the tab badges, plus sign-ups that never finished the shop form and approved shops with unchecked changes. */
adminRouter.get('/vendors/counts', async (_req, res, next) => {
  try {
    const [rows, unfinished, changed] = await Promise.all([
      prisma.vendor.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.user.count({ where: { role: 'VENDOR', vendor: null } }),
      prisma.vendor.count({ where: { status: 'APPROVED', changedAfterApprovalAt: { not: null } } }),
    ]);
    const counts = { PENDING: 0, APPROVED: 0, REJECTED: 0, SUSPENDED: 0, UNFINISHED: unfinished, CHANGED: changed } as Record<string, number>;
    for (const r of rows) counts[r.status] = r._count._all;
    res.json({ counts });
  } catch (e) { next(e); }
});

/** Business owners who created an account but never submitted their shop details. */
adminRouter.get('/unfinished', async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({ where: { role: 'VENDOR', vendor: null }, orderBy: { createdAt: 'desc' }, take: 200 });
    res.json({ users: users.map((u) => ({ id: u.id, name: u.name, phone: u.phone, email: u.email, createdAt: u.createdAt })) });
  } catch (e) { next(e); }
});

/** Admin has looked at an approved shop's recent changes. */
adminRouter.post('/vendors/:id/checked', async (req, res, next) => {
  try {
    const v = await prisma.vendor.findUnique({ where: { id: String(req.params.id) } });
    if (!v) throw notFound('VENDOR_NOT_FOUND', 'Vendor not found');
    const updated = await prisma.vendor.update({ where: { id: v.id }, data: { changedAfterApprovalAt: null }, include: { user: true } });
    res.json({ vendor: adminVendor(updated) });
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
        ...ownerVendor(v), ...rating, createdAt: v.createdAt, changedAfterApprovalAt: v.changedAfterApprovalAt,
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

adminRouter.patch('/vendors/:id/status', validate(z.object({
  status: z.enum(STATUSES),
  /** Shown to the owner. Required to reject, optional to suspend. */
  note: z.string().trim().max(500).optional(),
})), async (req, res, next) => {
  try {
    const { status, note } = req.body as { status: typeof STATUSES[number]; note?: string };
    const v = await prisma.vendor.findUnique({ where: { id: String(req.params.id) } });
    if (!v) throw notFound('VENDOR_NOT_FOUND', 'Vendor not found');
    if (status === 'REJECTED' && (!note || note.length < 3))
      throw badRequest('NOTE_REQUIRED', 'Tell the owner what to fix', [{ field: 'note', message: 'required' }]);
    const keepsNote = status === 'REJECTED' || status === 'SUSPENDED';
    const updated = await prisma.vendor.update({
      where: { id: v.id },
      data: {
        status, reviewNote: keepsNote ? note || null : null, reviewedAt: new Date(),
        ...(status === 'APPROVED' && { changedAfterApprovalAt: null }),
      },
      include: { user: true },
    });
    // Tell the owner. Re-sending the same status (e.g. editing a rejection note) emails again, on purpose.
    const kind = status === 'APPROVED' ? (v.status === 'SUSPENDED' ? 'reactivated' : v.status === 'APPROVED' ? null : 'approved')
      : status === 'REJECTED' ? 'rejected' : status === 'SUSPENDED' ? 'suspended' : null;
    if (kind) await sendEmail(kind, updated.user, { shop: shopNameFor(updated, updated.user.language), note: updated.reviewNote });
    res.json({ vendor: adminVendor(updated) });
  } catch (e) { next(e); }
});
