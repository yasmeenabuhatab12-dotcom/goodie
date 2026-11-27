import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notFound } from '../lib/errors.js';
import { publicVendor } from '../lib/serialize.js';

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

adminRouter.patch('/vendors/:id/status', validate(z.object({ status: z.enum(['PENDING', 'APPROVED', 'SUSPENDED']) })), async (req, res, next) => {
  try {
    const v = await prisma.vendor.findUnique({ where: { id: String(req.params.id) } });
    if (!v) throw notFound('VENDOR_NOT_FOUND', 'Vendor not found');
    const updated = await prisma.vendor.update({ where: { id: v.id }, data: { status: req.body.status } });
    res.json({ vendor: publicVendor(updated) });
  } catch (e) { next(e); }
});
