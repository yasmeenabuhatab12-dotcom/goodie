import type { Prisma } from '@prisma/client';
import { ammanDayBounds } from './time.js';

const ACTIVE = ['RESERVED', 'PAID'] as const;

/**
 * Generate a 4-digit pickup code that is unique among this vendor's active
 * orders for the bag's pickup day. Must run inside a transaction; takes a
 * per-vendor advisory lock so two concurrent orders can't pick the same code.
 */
export async function generatePickupCode(tx: Prisma.TransactionClient, vendorId: string, pickupStart: Date) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${vendorId}))`;
  const { start, end } = ammanDayBounds(pickupStart);
  const taken = new Set(
    (await tx.order.findMany({
      where: { status: { in: [...ACTIVE] }, bag: { vendorId, pickupStart: { gte: start, lt: end } } },
      select: { pickupCode: true },
    })).map((o) => o.pickupCode),
  );
  for (let i = 0; i < 50; i++) {
    const code = String(Math.floor(1000 + Math.random() * 9000)); // 1000–9999, no leading-zero confusion
    if (!taken.has(code)) return code;
  }
  for (let n = 1000; n <= 9999; n++) if (!taken.has(String(n))) return String(n);
  throw new Error('No pickup codes left for this vendor today');
}

/** QR payload format: GOODIE:<orderId>:<code> */
export const qrPayload = (orderId: string, code: string) => `GOODIE:${orderId}:${code}`;
export function parseScan(input: string): { orderId?: string; code: string } | null {
  const s = input.trim();
  const m = /^GOODIE:([a-z0-9]+):(\d{4})$/i.exec(s);
  if (m) return { orderId: m[1], code: m[2] };
  const digits = s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660));
  return /^\d{4}$/.test(digits) ? { code: digits } : null;
}
