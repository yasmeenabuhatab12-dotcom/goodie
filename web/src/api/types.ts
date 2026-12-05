export type Role = 'CUSTOMER' | 'VENDOR' | 'ADMIN';
export type Category = 'BAKERY' | 'SWEETS' | 'RESTAURANT' | 'CAFE' | 'HOTEL' | 'SUPERMARKET';
export type Neighbourhood = 'ABDOUN' | 'SWEIFIEH' | 'JABAL_AMMAN' | 'SHMEISANI' | 'ABDALI' | 'KHALDA' | 'TLA_AL_ALI' | 'JUBEIHA' | 'AL_BALAD' | 'DABOUQ';
export type OrderStatus = 'RESERVED' | 'PAID' | 'COLLECTED' | 'NO_SHOW' | 'CANCELLED' | 'REFUNDED';
export type VendorStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export const CATEGORIES: Category[] = ['BAKERY', 'SWEETS', 'RESTAURANT', 'CAFE', 'HOTEL', 'SUPERMARKET'];
export const NEIGHBOURHOODS: Neighbourhood[] = ['ABDOUN', 'SWEIFIEH', 'JABAL_AMMAN', 'SHMEISANI', 'ABDALI', 'KHALDA', 'TLA_AL_ALI', 'JUBEIHA', 'AL_BALAD', 'DABOUQ'];
export const ALLERGENS = ['GLUTEN', 'DAIRY', 'EGGS', 'NUTS', 'SESAME', 'SOY', 'FISH'] as const;
export const DIETARY = ['VEGETARIAN', 'VEGAN', 'HALAL'] as const;
/** Approximate centre of each neighbourhood, used to pre-place the onboarding map pin. */
export const HOOD_CENTRES: Record<Neighbourhood, [number, number]> = {
  ABDOUN: [31.9466, 35.8826], SWEIFIEH: [31.9555, 35.8630], JABAL_AMMAN: [31.9522, 35.9181], SHMEISANI: [31.9730, 35.8990],
  ABDALI: [31.9640, 35.9095], KHALDA: [31.9975, 35.8390], TLA_AL_ALI: [31.9890, 35.8660], JUBEIHA: [32.0190, 35.8710],
  AL_BALAD: [31.9516, 35.9334], DABOUQ: [31.9836, 35.8152],
};

export interface User { id: string; name: string; phone: string; email?: string | null; role: Role; language: 'ar' | 'en'; usesDemoPassword?: boolean;
  emailVerified?: boolean; /** Has to type the emailed code before ordering or setting up a shop. */ mustVerifyEmail?: boolean }
export interface Vendor {
  id: string; businessName: string; businessNameAr?: string | null; category: Category; neighbourhood: Neighbourhood;
  lat: number; lng: number; address: string; logoUrl?: string | null; status: VendorStatus; cashEnabled: boolean;
  ratingAvg?: number | null; ratingCount?: number;
  /** Owner/admin only: the admin's message when rejected or suspended. */
  reviewNote?: string | null; submittedAt?: string; reviewedAt?: string | null;
}
export interface Bag {
  id: string; vendorId: string; titleAr: string; titleEn: string; descriptionAr?: string | null; descriptionEn?: string | null;
  category: Category; originalValue: number; price: number; quantity: number; quantityLeft: number;
  pickupStart: string; pickupEnd: string; reservationsCloseAt: string; allergens: string[]; dietaryTags: string[];
  isActive: boolean; canReserve: boolean; vendor?: Vendor; distanceKm?: number; photoUrl?: string | null;
}
export interface Order {
  id: string; bagId: string; quantity: number; total: number; paymentMethod: 'CASH' | 'CARD'; status: OrderStatus;
  pickupCode: string; qr?: string; createdAt: string; collectedAt?: string | null; bag?: Bag;
  customer?: { id: string; name: string; phone: string };
  review?: { rating: number; comment?: string | null } | null;
}
export interface AdminVendor extends Vendor { createdAt: string; changedAfterApprovalAt?: string | null; owner: { name: string; phone: string; email?: string | null } }

export interface PublicReview { rating: number; comment?: string | null; createdAt: string; by: string }
