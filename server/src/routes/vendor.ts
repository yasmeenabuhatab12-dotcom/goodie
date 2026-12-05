import { Router } from 'express';
import { requireVerifiedEmail } from '../lib/emailVerification.js';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { ownerVendor, serializeBag, serializeOrder } from '../lib/serialize.js';
import { ALLERGENS, DIETARY_TAGS, zCategory, zNeighbourhood } from '../lib/enums.js';
import { HOUR, MIN, RESERVATION_CUTOFF_MS, ammanDay, ammanDayBounds, ammanTime, TZ } from '../lib/time.js';
import { parseScan } from '../lib/pickupCode.js';
import { imageUrl } from './uploads.js';
import { vendorRatings } from '../lib/ratings.js';
import { formatInTimeZone } from 'date-fns-tz';
import { sendEmail, shopNameFor } from '../lib/email.js';

export const vendorRouter = Router();
vendorRouter.use(requireAuth, requireRole('VENDOR'), requireVerifiedEmail);

async function myVendor(userId: string) {
  const v = await prisma.vendor.findUnique({ where: { userId } });
  if (!v) throw notFound('VENDOR_PROFILE_MISSING', 'Please complete your business profile first');
  return v;
}
async function myApprovedVendor(userId: string) {
  const v = await myVendor(userId);
  if (v.status === 'PENDING') throw forbidden('Your business is waiting for approval');
  if (v.status === 'REJECTED') throw forbidden('Your application needs changes. Please update your shop details and resubmit.');
  if (v.status === 'SUSPENDED') throw forbidden('Your business account is suspended. Please contact Goodie support.');
  return v;
}

// ── Profile / onboarding ────────────────────────────────────────────────────
const profileSchema = z.object({
  // Either name is enough: many Amman shops only have an Arabic name.
  businessName: z.string().trim().max(80).optional().or(z.literal('').transform(() => undefined)),
  businessNameAr: z.string().trim().max(80).optional().or(z.literal('').transform(() => undefined)),
  category: zCategory,
  neighbourhood: zNeighbourhood,
  // Greater Amman bounding box
  lat: z.number().min(31.75, 'Location must be in Amman').max(32.15, 'Location must be in Amman'),
  lng: z.number().min(35.7, 'Location must be in Amman').max(36.15, 'Location must be in Amman'),
  address: z.string().trim().min(5, 'Please add a street address or landmark').max(200),
  logoUrl: imageUrl.nullable().optional().or(z.literal('').transform(() => null)),
  cashEnabled: z.boolean().default(true),
});

/** At least one name, 2+ characters. With no English name the Arabic one is stored in businessName too. */
function names(en?: string | null, ar?: string | null) {
  const businessName = en || ar;
  if (!businessName || businessName.length < 2)
    throw badRequest('NAME_REQUIRED', 'Enter your business name in Arabic or English', [{ field: 'businessNameAr', message: 'required' }, { field: 'businessName', message: 'required' }]);
  return { businessName, businessNameAr: ar ?? null };
}

/** Fields customers rely on to find the shop; changing them after approval flags the shop for the admin. */
const KEY_FIELDS = ['businessName', 'businessNameAr', 'category', 'neighbourhood', 'address', 'lat', 'lng'] as const;

vendorRouter.get('/profile', async (req, res, next) => {
  try {
    const v = await prisma.vendor.findUnique({ where: { userId: req.user!.id } });
    const rating = v ? (await vendorRatings([v.id])).get(v.id) : undefined;
    res.json({ vendor: v ? { ...ownerVendor(v), ...(rating ?? { ratingAvg: null, ratingCount: 0 }) } : null });
  } catch (e) { next(e); }
});

vendorRouter.post('/profile', validate(profileSchema), async (req, res, next) => {
  try {
    if (await prisma.vendor.findUnique({ where: { userId: req.user!.id } }))
      throw conflict('VENDOR_EXISTS', 'You already have a business profile');
    const data = { ...req.body, ...names(req.body.businessName, req.body.businessNameAr) };
    const v = await prisma.vendor.create({ data: { ...data, userId: req.user!.id, status: 'PENDING' }, include: { user: true } });
    await sendEmail('applicationReceived', v.user, { shop: shopNameFor(v, v.user.language) });
    res.status(201).json({ vendor: ownerVendor(v) });
  } catch (e) { next(e); }
});

vendorRouter.patch('/profile', validate(profileSchema.partial()), async (req, res, next) => {
  try {
    const v = await myVendor(req.user!.id);
    const body = req.body as Partial<z.infer<typeof profileSchema>>;
    const data: Record<string, unknown> = { ...body };
    if ('businessName' in body || 'businessNameAr' in body) {
      // A name field that was sent empty means "clear it"; one that wasn't sent keeps its value.
      const en = 'businessName' in body ? body.businessName : (v.businessName !== v.businessNameAr ? v.businessName : undefined);
      const ar = 'businessNameAr' in body ? body.businessNameAr : v.businessNameAr;
      Object.assign(data, names(en, ar));
    }
    if (v.status === 'REJECTED') {
      // Saving fixed details sends the application back for review.
      Object.assign(data, { status: 'PENDING', submittedAt: new Date() });
    } else if (v.status === 'APPROVED' && KEY_FIELDS.some((k) => k in data && data[k] !== (v as any)[k])) {
      data.changedAfterApprovalAt = new Date();
    }
    const updated = await prisma.vendor.update({ where: { id: v.id }, data, include: { user: true } });
    if (v.status === 'REJECTED') await sendEmail('applicationReceived', updated.user, { shop: shopNameFor(updated, updated.user.language) });
    res.json({ vendor: ownerVendor(updated) });
  } catch (e) { next(e); }
});

// ── Bags ────────────────────────────────────────────────────────────────────
const bagFields = z.object({
  titleAr: z.string().trim().min(2, 'Arabic title is required').max(80),
  titleEn: z.string().trim().min(2, 'English title is required').max(80),
  descriptionAr: z.string().trim().max(300).optional(),
  descriptionEn: z.string().trim().max(300).optional(),
  category: zCategory.optional(),
  /** fils (1 JOD = 1000) */
  originalValue: z.number().int().min(500, 'Value must be at least 0.500 JOD').max(200_000),
  price: z.number().int().min(250, 'Price must be at least 0.250 JOD'),
  quantity: z.number().int().min(1, 'At least 1 bag').max(100),
  pickupStart: z.coerce.date(),
  pickupEnd: z.coerce.date(),
  allergens: z.array(z.enum(ALLERGENS)).default([]),
  dietaryTags: z.array(z.enum(DIETARY_TAGS)).default([]),
  isActive: z.boolean().default(true),
  photoUrl: imageUrl.nullable().optional(),
});

type BagInput = z.infer<typeof bagFields>;
function checkBagRules(b: Partial<BagInput>, existing?: { originalValue: number; price: number; pickupStart: Date; pickupEnd: Date }) {
  const value = b.originalValue ?? existing?.originalValue;
  const price = b.price ?? existing?.price;
  const start = b.pickupStart ?? existing?.pickupStart;
  const end = b.pickupEnd ?? existing?.pickupEnd;
  if (value != null && price != null && price * 2 > value)
    throw badRequest('PRICE_TOO_HIGH', 'Price must be 50% of the original value or less', [{ field: 'price', message: 'max 50%' }]);
  if (start && end) {
    if (end <= start) throw badRequest('INVALID_PICKUP_WINDOW', 'Pickup must end after it starts', [{ field: 'pickupEnd', message: 'after start' }]);
    if (end.getTime() - start.getTime() < 30 * MIN) throw badRequest('INVALID_PICKUP_WINDOW', 'Pickup window must be at least 30 minutes', [{ field: 'pickupEnd', message: 'min 30 min' }]);
    if (end.getTime() - start.getTime() > 12 * HOUR) throw badRequest('INVALID_PICKUP_WINDOW', 'Pickup window can be at most 12 hours', [{ field: 'pickupEnd', message: 'max 12 h' }]);
  }
}

vendorRouter.get('/bags', async (req, res, next) => {
  try {
    const v = await myVendor(req.user!.id);
    const bags = await prisma.bag.findMany({
      where: { vendorId: v.id, pickupEnd: { gt: new Date(Date.now() - 24 * HOUR) } },
      orderBy: [{ pickupStart: 'asc' }],
    });
    res.json({ bags: bags.map((b) => serializeBag(b)) });
  } catch (e) { next(e); }
});

vendorRouter.post('/bags', validate(bagFields), async (req, res, next) => {
  try {
    const v = await myApprovedVendor(req.user!.id);
    const b = req.body as BagInput;
    checkBagRules(b);
    if (b.pickupEnd.getTime() <= Date.now() + RESERVATION_CUTOFF_MS)
      throw badRequest('PICKUP_TOO_SOON', 'Pickup must end at least 30 minutes from now so customers can reserve', [{ field: 'pickupEnd', message: 'too soon' }]);
    const bag = await prisma.bag.create({ data: { ...b, category: b.category ?? v.category, vendorId: v.id, quantityLeft: b.quantity } });
    res.status(201).json({ bag: serializeBag(bag) });
  } catch (e) { next(e); }
});

/** Defaults for "Post surplus now" — copy last bag's content, pick a sensible window. */
const TEMPLATES: Record<string, { titleAr: string; titleEn: string; descriptionAr: string; descriptionEn: string; allergens: string[] }> = {
  BAKERY: { titleAr: 'كيس مخبوزات مفاجئ', titleEn: 'Surprise Bakery Bag', descriptionAr: 'تشكيلة من خبز ومعجنات اليوم', descriptionEn: "A mix of today's bread and pastries", allergens: ['GLUTEN', 'SESAME'] },
  SWEETS: { titleAr: 'كيس حلويات مفاجئ', titleEn: 'Surprise Sweets Bag', descriptionAr: 'تشكيلة من حلويات اليوم', descriptionEn: "A selection of today's sweets", allergens: ['GLUTEN', 'DAIRY', 'NUTS'] },
  RESTAURANT: { titleAr: 'وجبة مفاجئة', titleEn: 'Surprise Meal Bag', descriptionAr: 'أطباق طازجة من مطبخ اليوم', descriptionEn: "Fresh dishes from today's kitchen", allergens: [] },
  CAFE: { titleAr: 'كيس مقهى مفاجئ', titleEn: 'Surprise Café Bag', descriptionAr: 'كيك وسندويشات ومعجنات', descriptionEn: 'Cakes, sandwiches and pastries', allergens: ['GLUTEN', 'DAIRY'] },
  HOTEL: { titleAr: 'كيس بوفيه مفاجئ', titleEn: 'Surprise Buffet Bag', descriptionAr: 'مختارات من بوفيه الفندق', descriptionEn: "A selection from the hotel's buffet", allergens: [] },
  SUPERMARKET: { titleAr: 'كيس بقالة مفاجئ', titleEn: 'Surprise Grocery Bag', descriptionAr: 'منتجات قريبة من تاريخ الانتهاء', descriptionEn: 'Products close to their best-before date', allergens: [] },
};

function defaultWindow(now: Date, last?: { pickupStart: Date; pickupEnd: Date }) {
  const today = ammanDay(now);
  if (last) {
    const s = ammanTime(today, formatInTimeZone(last.pickupStart, TZ, 'HH:mm'));
    const e = ammanTime(today, formatInTimeZone(last.pickupEnd, TZ, 'HH:mm'));
    if (e > s && e.getTime() - now.getTime() >= 90 * MIN) return { pickupStart: s < now ? now : s, pickupEnd: e };
  }
  // now + 1h, rounded up to the next half hour, for 2 hours
  const startMs = Math.ceil((now.getTime() + HOUR) / (30 * MIN)) * 30 * MIN;
  let start = new Date(startMs);
  let end = new Date(startMs + 2 * HOUR);
  const latest = ammanTime(today, '23:30');
  if (end > latest) {
    if (latest.getTime() - now.getTime() >= 90 * MIN) { end = latest; start = new Date(Math.max(now.getTime(), end.getTime() - 2 * HOUR)); }
    else {
      const tomorrow = ammanDay(new Date(now.getTime() + 24 * HOUR));
      start = ammanTime(tomorrow, '18:00'); end = ammanTime(tomorrow, '20:00');
    }
  }
  return { pickupStart: start, pickupEnd: end };
}

vendorRouter.get('/bags/quick-defaults', async (req, res, next) => {
  try {
    const v = await myApprovedVendor(req.user!.id);
    res.json({ defaults: await quickDefaults(v.id, v.category) });
  } catch (e) { next(e); }
});

async function quickDefaults(vendorId: string, category: string) {
  const last = await prisma.bag.findFirst({ where: { vendorId }, orderBy: { createdAt: 'desc' } });
  const t = TEMPLATES[category] ?? TEMPLATES.BAKERY;
  const win = defaultWindow(new Date(), last ?? undefined);
  return last
    ? { titleAr: last.titleAr, titleEn: last.titleEn, descriptionAr: last.descriptionAr ?? undefined, descriptionEn: last.descriptionEn ?? undefined,
        category: last.category, originalValue: last.originalValue, price: last.price, quantity: last.quantity,
        allergens: last.allergens, dietaryTags: last.dietaryTags, photoUrl: last.photoUrl, ...win }
    : { ...t, category, originalValue: 6000, price: 2500, quantity: 3, dietaryTags: [] as string[], ...win };
}

vendorRouter.post('/bags/quick', validate(z.object({ quantity: z.number().int().min(1).max(100).optional() })), async (req, res, next) => {
  try {
    const v = await myApprovedVendor(req.user!.id);
    const d = await quickDefaults(v.id, v.category);
    const quantity = req.body.quantity ?? d.quantity;
    const data = { ...d, quantity, quantityLeft: quantity, vendorId: v.id, isActive: true } as any;
    checkBagRules(data);
    const bag = await prisma.bag.create({ data });
    res.status(201).json({ bag: serializeBag(bag) });
  } catch (e) { next(e); }
});

async function ownBag(userId: string, bagId: string) {
  const v = await myVendor(userId);
  const bag = await prisma.bag.findUnique({ where: { id: bagId } });
  if (!bag || bag.vendorId !== v.id) throw notFound('BAG_NOT_FOUND', 'Bag not found');
  return { v, bag };
}

vendorRouter.get('/bags/:id', async (req, res, next) => {
  try {
    const { bag } = await ownBag(req.user!.id, String(req.params.id));
    res.json({ bag: serializeBag(bag) });
  } catch (e) { next(e); }
});

vendorRouter.patch('/bags/:id', validate(bagFields.partial()), async (req, res, next) => {
  try {
    const { v, bag } = await ownBag(req.user!.id, String(req.params.id));
    if (v.status !== 'APPROVED') await myApprovedVendor(req.user!.id); // throws the right message
    const { quantity, ...rest } = req.body as Partial<BagInput>;
    checkBagRules(rest, bag);
    const updated = await prisma.$transaction(async (tx) => {
      if (quantity != null && quantity !== bag.quantity) {
        // Atomically shift quantityLeft by the same delta; refuse if it would drop below already-reserved bags.
        const n = await tx.$executeRaw`
          UPDATE "Bag" SET "quantityLeft" = "quantityLeft" + (${quantity}::int - "quantity"), "quantity" = ${quantity}::int
          WHERE "id" = ${bag.id} AND "quantityLeft" + (${quantity}::int - "quantity") >= 0`;
        if (n === 0) {
          const reserved = bag.quantity - bag.quantityLeft;
          throw badRequest('QUANTITY_BELOW_RESERVED', `${reserved} bags are already reserved — quantity can't be lower than that`, [{ field: 'quantity', message: `min ${reserved}` }]);
        }
      }
      return tx.bag.update({ where: { id: bag.id }, data: rest });
    });
    res.json({ bag: serializeBag(updated) });
  } catch (e) { next(e); }
});

vendorRouter.patch('/bags/:id/active', validate(z.object({ isActive: z.boolean() })), async (req, res, next) => {
  try {
    const { bag } = await ownBag(req.user!.id, String(req.params.id));
    const updated = await prisma.bag.update({ where: { id: bag.id }, data: { isActive: req.body.isActive } });
    res.json({ bag: serializeBag(updated) });
  } catch (e) { next(e); }
});

// ── Today's pickups ─────────────────────────────────────────────────────────
vendorRouter.get('/pickups/today', async (req, res, next) => {
  try {
    const v = await myVendor(req.user!.id);
    const { start, end } = ammanDayBounds();
    const orders = await prisma.order.findMany({
      where: { bag: { vendorId: v.id, pickupStart: { gte: start, lt: end } }, status: { not: 'CANCELLED' } },
      include: { bag: true, customer: true },
      orderBy: [{ bag: { pickupStart: 'asc' } }, { createdAt: 'asc' }],
    });
    res.json({ orders: orders.map(serializeOrder) });
  } catch (e) { next(e); }
});

vendorRouter.post('/pickups/lookup', validate(z.object({ code: z.string().min(1, 'Enter the 4-digit code') })), async (req, res, next) => {
  try {
    const v = await myVendor(req.user!.id);
    const parsed = parseScan(req.body.code);
    if (!parsed) throw badRequest('INVALID_CODE', 'Pickup codes are 4 digits');
    const { start, end } = ammanDayBounds();
    const o = await prisma.order.findFirst({
      where: {
        pickupCode: parsed.code, ...(parsed.orderId && { id: parsed.orderId }),
        bag: { vendorId: v.id, pickupStart: { gte: start, lt: end } },
      },
      include: { bag: true, customer: true },
      orderBy: { createdAt: 'desc' },
    });
    if (!o) throw notFound('CODE_NOT_FOUND', 'No order with this code for today');
    res.json({ order: serializeOrder(o) });
  } catch (e) { next(e); }
});

async function ownOrder(userId: string, orderId: string) {
  const v = await myVendor(userId);
  const o = await prisma.order.findUnique({ where: { id: orderId }, include: { bag: true } });
  if (!o || o.bag.vendorId !== v.id) throw notFound('ORDER_NOT_FOUND', 'Order not found');
  return o;
}

vendorRouter.post('/orders/:id/collect', async (req, res, next) => {
  try {
    const o = await ownOrder(req.user!.id, String(req.params.id));
    if (o.status === 'COLLECTED') throw conflict('ALREADY_COLLECTED', 'This order was already collected');
    if (o.status !== 'RESERVED' && o.status !== 'PAID') throw conflict('ORDER_NOT_ACTIVE', `This order is ${o.status.toLowerCase().replace('_', '-')}`);
    if (ammanDay(o.bag.pickupStart) !== ammanDay(new Date())) throw conflict('NOT_PICKUP_DAY', 'This order is not for today');
    const { count } = await prisma.order.updateMany({
      where: { id: o.id, status: { in: ['RESERVED', 'PAID'] } },
      data: { status: 'COLLECTED', collectedAt: new Date() },
    });
    if (count === 0) throw conflict('ALREADY_COLLECTED', 'This order was already collected');
    const updated = await prisma.order.findUniqueOrThrow({ where: { id: o.id }, include: { bag: true, customer: true } });
    res.json({ order: serializeOrder(updated) });
  } catch (e) { next(e); }
});

vendorRouter.post('/orders/:id/no-show', async (req, res, next) => {
  try {
    const o = await ownOrder(req.user!.id, String(req.params.id));
    if (o.status !== 'RESERVED' && o.status !== 'PAID') throw conflict('ORDER_NOT_ACTIVE', `This order is ${o.status.toLowerCase().replace('_', '-')}`);
    if (Date.now() < o.bag.pickupStart.getTime()) throw conflict('PICKUP_NOT_STARTED', 'You can mark a no-show once the pickup window has started');
    const { count } = await prisma.order.updateMany({
      where: { id: o.id, status: { in: ['RESERVED', 'PAID'] } }, data: { status: 'NO_SHOW' },
    });
    if (count === 0) throw conflict('ORDER_NOT_ACTIVE', 'This order is no longer active');
    const updated = await prisma.order.findUniqueOrThrow({ where: { id: o.id }, include: { bag: true, customer: true } });
    res.json({ order: serializeOrder(updated) });
  } catch (e) { next(e); }
});
