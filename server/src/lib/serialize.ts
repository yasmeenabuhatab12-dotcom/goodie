import type { Bag, Vendor, Order, User } from '@prisma/client';
import { distanceKm } from './geo.js';
import { reservationsCloseAt } from './time.js';
import { mustVerifyEmail } from './emailVerification.js';

export const publicUser = (u: User) => ({
  id: u.id, name: u.name, phone: u.phone, email: u.email, role: u.role, language: u.language, createdAt: u.createdAt,
  emailVerified: !!u.emailVerifiedAt, mustVerifyEmail: mustVerifyEmail(u),
});

export const publicVendor = (v: Vendor) => ({
  id: v.id, businessName: v.businessName, businessNameAr: v.businessNameAr, category: v.category,
  neighbourhood: v.neighbourhood, lat: v.lat, lng: v.lng, address: v.address, logoUrl: v.logoUrl,
  status: v.status, cashEnabled: v.cashEnabled,
});

/** What the shop's owner (and the admin) see on top of the public fields. Never send this to customers. */
export const ownerVendor = (v: Vendor) => ({
  ...publicVendor(v), reviewNote: v.reviewNote, reviewedAt: v.reviewedAt, submittedAt: v.submittedAt,
});

export function serializeBag(b: Bag & { vendor?: Vendor }, from?: { lat: number; lng: number }, now = new Date()) {
  const closesAt = reservationsCloseAt(b.pickupEnd);
  return {
    id: b.id, vendorId: b.vendorId, titleAr: b.titleAr, titleEn: b.titleEn,
    descriptionAr: b.descriptionAr, descriptionEn: b.descriptionEn, category: b.category,
    originalValue: b.originalValue, price: b.price, quantity: b.quantity, quantityLeft: b.quantityLeft,
    pickupStart: b.pickupStart, pickupEnd: b.pickupEnd, reservationsCloseAt: closesAt,
    allergens: b.allergens, dietaryTags: b.dietaryTags, isActive: b.isActive, photoUrl: b.photoUrl,
    canReserve: b.isActive && b.quantityLeft > 0 && now < closesAt,
    vendor: b.vendor ? publicVendor(b.vendor) : undefined,
    distanceKm: b.vendor && from ? distanceKm(from, b.vendor) : undefined,
  };
}

export const serializeOrder = (o: Order & { bag?: Bag & { vendor?: Vendor }; customer?: User; review?: { rating: number; comment: string | null } | null }) => ({
  id: o.id, bagId: o.bagId, customerId: o.customerId, quantity: o.quantity, total: o.total,
  paymentMethod: o.paymentMethod, status: o.status, pickupCode: o.pickupCode, expiresAt: o.expiresAt,
  collectedAt: o.collectedAt, cancelledAt: o.cancelledAt, createdAt: o.createdAt,
  bag: o.bag ? serializeBag(o.bag) : undefined,
  customer: o.customer ? { id: o.customer.id, name: o.customer.name, phone: o.customer.phone } : undefined,
  review: o.review ? { rating: o.review.rating, comment: o.review.comment } : null,
});
