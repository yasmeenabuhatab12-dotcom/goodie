import { Router } from 'express';
import { requireVerifiedEmail } from '../lib/emailVerification.js';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ApiError, conflict, notFound } from '../lib/errors.js';
import { serializeOrder } from '../lib/serialize.js';
import { generatePickupCode, qrPayload } from '../lib/pickupCode.js';
import { CANCEL_WINDOW_MS, RESERVATION_CUTOFF_MS } from '../lib/time.js';

export const ordersRouter = Router();
ordersRouter.use(requireAuth, requireRole('CUSTOMER'), requireVerifiedEmail);

export const MAX_PER_ORDER = 5;

const createSchema = z.object({
  bagId: z.string().min(1),
  quantity: z.number().int().min(1).max(MAX_PER_ORDER, `You can reserve up to ${MAX_PER_ORDER} bags at once`).default(1),
  paymentMethod: z.enum(['CASH', 'CARD']).default('CASH'),
});

ordersRouter.post('/', validate(createSchema), async (req, res, next) => {
  try {
    const { bagId, quantity, paymentMethod } = req.body as z.infer<typeof createSchema>;
    if (paymentMethod === 'CARD')
      throw new ApiError(501, 'CARD_NOT_AVAILABLE', 'Card payment is coming soon. Please pay cash at pickup.');

    const order = await prisma.$transaction(async (tx) => {
      const bag = await tx.bag.findUnique({ where: { id: bagId }, include: { vendor: true } });
      if (!bag || bag.vendor.status !== 'APPROVED') throw notFound('BAG_NOT_FOUND', 'This bag is no longer available');
      if (!bag.isActive) throw conflict('BAG_PAUSED', 'This bag is not available right now');
      if (!bag.vendor.cashEnabled) throw conflict('CASH_NOT_ACCEPTED', 'This shop does not accept cash at pickup');
      const cutoff = new Date(Date.now() + RESERVATION_CUTOFF_MS);
      if (bag.pickupEnd <= cutoff) throw conflict('RESERVATIONS_CLOSED', 'Reservations close 30 minutes before the pickup window ends');

      // Atomic, race-safe decrement: only succeeds if enough are left at the moment of the UPDATE.
      const { count } = await tx.bag.updateMany({
        where: { id: bagId, isActive: true, quantityLeft: { gte: quantity }, pickupEnd: { gt: cutoff } },
        data: { quantityLeft: { decrement: quantity } },
      });
      if (count === 0) {
        const fresh = await tx.bag.findUniqueOrThrow({ where: { id: bagId } });
        if (fresh.quantityLeft === 0) throw conflict('BAG_SOLD_OUT', 'Sorry, this bag just sold out');
        throw conflict('NOT_ENOUGH_LEFT', `Only ${fresh.quantityLeft} left`);
      }

      const pickupCode = await generatePickupCode(tx, bag.vendorId, bag.pickupStart);
      return tx.order.create({
        data: { bagId, customerId: req.user!.id, quantity, total: bag.price * quantity, paymentMethod, pickupCode },
        include: { bag: { include: { vendor: true } } },
      });
    });
    res.status(201).json({ order: { ...serializeOrder(order), qr: qrPayload(order.id, order.pickupCode) } });
  } catch (e) { next(e); }
});

ordersRouter.get('/mine', async (req, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      where: { customerId: req.user!.id },
      include: { bag: { include: { vendor: true } }, review: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ orders: orders.map((o) => ({ ...serializeOrder(o), qr: qrPayload(o.id, o.pickupCode) })) });
  } catch (e) { next(e); }
});

ordersRouter.get('/:id', async (req, res, next) => {
  try {
    const o = await prisma.order.findUnique({ where: { id: String(req.params.id) }, include: { bag: { include: { vendor: true } }, review: true } });
    if (!o || o.customerId !== req.user!.id) throw notFound('ORDER_NOT_FOUND', 'Order not found');
    res.json({ order: { ...serializeOrder(o), qr: qrPayload(o.id, o.pickupCode) } });
  } catch (e) { next(e); }
});

ordersRouter.post('/:id/cancel', async (req, res, next) => {
  try {
    const order = await prisma.$transaction(async (tx) => {
      const o = await tx.order.findUnique({ where: { id: String(req.params.id) }, include: { bag: true } });
      if (!o || o.customerId !== req.user!.id) throw notFound('ORDER_NOT_FOUND', 'Order not found');
      if (o.status !== 'RESERVED' && o.status !== 'PAID')
        throw conflict('ORDER_NOT_CANCELLABLE', 'This order can no longer be cancelled');
      if (Date.now() > o.bag.pickupStart.getTime() - CANCEL_WINDOW_MS)
        throw conflict('CANCEL_WINDOW_PASSED', 'Orders can only be cancelled up to 2 hours before pickup starts');
      // Guard against double-cancel races: only flip if still active.
      const { count } = await tx.order.updateMany({
        where: { id: o.id, status: { in: ['RESERVED', 'PAID'] } },
        data: { status: o.status === 'PAID' ? 'REFUNDED' : 'CANCELLED', cancelledAt: new Date() },
      });
      if (count === 0) throw conflict('ORDER_NOT_CANCELLABLE', 'This order can no longer be cancelled');
      await tx.bag.update({ where: { id: o.bagId }, data: { quantityLeft: { increment: o.quantity } } });
      return tx.order.findUniqueOrThrow({ where: { id: o.id }, include: { bag: { include: { vendor: true } } } });
    });
    res.json({ order: serializeOrder(order) });
  } catch (e) { next(e); }
});


ordersRouter.post('/:id/review', validate(z.object({
  rating: z.number().int().min(1, 'Choose 1 to 5 stars').max(5, 'Choose 1 to 5 stars'),
  comment: z.string().trim().max(500).optional().transform((v) => v || undefined),
})), async (req, res, next) => {
  try {
    const o = await prisma.order.findUnique({ where: { id: String(req.params.id) }, include: { bag: true, review: true } });
    if (!o || o.customerId !== req.user!.id) throw notFound('ORDER_NOT_FOUND', 'Order not found');
    if (o.status !== 'COLLECTED') throw conflict('REVIEW_NOT_ALLOWED', 'You can rate an order after you collect it');
    if (o.review) throw conflict('ALREADY_REVIEWED', 'You already rated this order');
    const review = await prisma.review.create({ data: { orderId: o.id, vendorId: o.bag.vendorId, rating: req.body.rating, comment: req.body.comment } });
    res.status(201).json({ review: { rating: review.rating, comment: review.comment, createdAt: review.createdAt } });
  } catch (e) { next(e); }
});
