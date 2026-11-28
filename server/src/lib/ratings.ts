import { prisma } from './prisma.js';

export type Rating = { ratingAvg: number | null; ratingCount: number };

/** Average rating + count per vendor, for a list of vendor ids. */
export async function vendorRatings(ids: string[]): Promise<Map<string, Rating>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const rows = await prisma.review.groupBy({ by: ['vendorId'], where: { vendorId: { in: unique } }, _avg: { rating: true }, _count: { _all: true } });
  return new Map(rows.map((r) => [r.vendorId, { ratingAvg: r._avg.rating ? Math.round(r._avg.rating * 10) / 10 : null, ratingCount: r._count._all }]));
}

/** Attach vendor ratings to serialized bags (mutates and returns them). */
export async function withRatings<T extends { vendor?: { id: string } & Partial<Rating> }>(bags: T[]): Promise<T[]> {
  const map = await vendorRatings(bags.flatMap((b) => (b.vendor ? [b.vendor.id] : [])));
  for (const b of bags) if (b.vendor) Object.assign(b.vendor, map.get(b.vendor.id) ?? { ratingAvg: null, ratingCount: 0 });
  return bags;
}
