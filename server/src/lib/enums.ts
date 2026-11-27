import { z } from 'zod';
export const CATEGORIES = ['BAKERY', 'SWEETS', 'RESTAURANT', 'CAFE', 'HOTEL', 'SUPERMARKET'] as const;
export const NEIGHBOURHOODS = ['ABDOUN', 'SWEIFIEH', 'JABAL_AMMAN', 'SHMEISANI', 'ABDALI', 'KHALDA', 'TLA_AL_ALI', 'JUBEIHA', 'AL_BALAD', 'DABOUQ'] as const;
export const ALLERGENS = ['GLUTEN', 'DAIRY', 'EGGS', 'NUTS', 'SESAME', 'SOY', 'FISH'] as const;
export const DIETARY_TAGS = ['VEGETARIAN', 'VEGAN', 'HALAL'] as const;
export const zCategory = z.enum(CATEGORIES);
export const zNeighbourhood = z.enum(NEIGHBOURHOODS);
