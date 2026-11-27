import { prisma } from '../lib/prisma.js';

/**
 * Cancels unpaid CARD reservations whose 10-minute hold has expired and puts
 * the quantity back. Card payments aren't built in Stage 1, so no order has
 * `expiresAt` set yet and this is a no-op — it's wired up so Stage 2 only
 * needs to set `expiresAt` when creating a card order.
 */
export async function expireCardReservations(now = new Date()) {
  const expired = await prisma.order.findMany({
    where: { paymentMethod: 'CARD', status: 'RESERVED', expiresAt: { lte: now } },
    select: { id: true },
  });
  let cancelled = 0;
  for (const { id } of expired) {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id, status: 'RESERVED' }, data: { status: 'CANCELLED', cancelledAt: now },
      });
      if (count === 1) {
        const o = await tx.order.findUniqueOrThrow({ where: { id } });
        await tx.bag.update({ where: { id: o.bagId }, data: { quantityLeft: { increment: o.quantity } } });
        cancelled++;
      }
    });
  }
  return cancelled;
}

export function startExpiryJob(intervalMs = 60_000) {
  const t = setInterval(() => { expireCardReservations().catch((e) => console.error('expiry job failed', e)); }, intervalMs);
  t.unref();
  return t;
}
