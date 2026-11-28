import type { PrismaClient } from '@prisma/client';
import { DEMO_BAGS, DEMO_VENDORS } from './data.js';
import { ammanDay, ammanTime, HOUR, RESERVATION_CUTOFF_MS } from '../lib/time.js';

const jod = (n: number) => Math.round(n * 1000);

/**
 * Keeps the sample shops looking alive: for every demo bag template, make sure
 * its next two pickup windows exist (today's if still reservable, plus the
 * following day's). Old demo bags with no orders are cleaned up.
 * Only touches vendors with isDemo = true. Safe to run any number of times.
 */
export async function refreshDemo(prisma: PrismaClient, now = new Date()) {
  const vendors = await prisma.vendor.findMany({ where: { isDemo: true } });
  const byName = new Map(vendors.map((v) => [v.businessName, v]));
  let created = 0;

  for (const t of DEMO_BAGS) {
    const tmpl = DEMO_VENDORS.find((d) => d.key === t.v);
    const vendor = tmpl && byName.get(tmpl.businessName);
    if (!vendor) continue;

    // Next two occurrences of this window, starting today (Amman time)
    const windows: { start: Date; end: Date }[] = [];
    for (let d = 0; windows.length < 2 && d < 4; d++) {
      const day = ammanDay(new Date(now.getTime() + d * 24 * HOUR));
      const start = ammanTime(day, t.win[0]);
      const end = ammanTime(day, t.win[1]);
      if (end.getTime() - RESERVATION_CUTOFF_MS > now.getTime()) windows.push({ start, end });
    }

    for (const w of windows) {
      const exists = await prisma.bag.findFirst({ where: { vendorId: vendor.id, titleEn: t.titleEn, pickupStart: w.start } });
      if (exists) continue;
      await prisma.bag.create({
        data: {
          vendorId: vendor.id, titleAr: t.titleAr, titleEn: t.titleEn, descriptionAr: t.descAr, descriptionEn: t.descEn,
          category: vendor.category, originalValue: jod(t.value), price: jod(t.price), quantity: t.qty, quantityLeft: t.qty,
          allergens: t.allergens ?? [], dietaryTags: t.tags ?? [], pickupStart: w.start, pickupEnd: w.end,
        },
      });
      created++;
    }
  }

  // Remove finished demo bags that nobody ordered (keeps history for ones with orders)
  const { count: removed } = await prisma.bag.deleteMany({
    where: { vendor: { isDemo: true }, pickupEnd: { lt: new Date(now.getTime() - 2 * 24 * HOUR) }, orders: { none: {} } },
  });
  return { created, removed };
}
