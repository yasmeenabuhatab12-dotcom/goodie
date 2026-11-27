import { fromZonedTime, toZonedTime, formatInTimeZone } from 'date-fns-tz';
export const TZ = 'Asia/Amman';

export const MIN = 60_000;
export const HOUR = 60 * MIN;
/** Reservations close this long before pickupEnd. */
export const RESERVATION_CUTOFF_MS = 30 * MIN;
/** Customers may cancel until this long before pickupStart. */
export const CANCEL_WINDOW_MS = 2 * HOUR;
/** Unpaid card reservations expire after this long. */
export const CARD_HOLD_MS = 10 * MIN;

/** [start, end) of the Amman calendar day containing `d`, as UTC instants. */
export function ammanDayBounds(d = new Date()) {
  const day = formatInTimeZone(d, TZ, 'yyyy-MM-dd');
  const start = fromZonedTime(`${day}T00:00:00`, TZ);
  const end = new Date(start.getTime() + 24 * HOUR);
  return { start, end, day };
}

/** Build a UTC instant from an Amman wall-clock date + "HH:mm". */
export function ammanTime(day: string, hhmm: string) {
  return fromZonedTime(`${day}T${hhmm}:00`, TZ);
}

export const ammanHour = (d: Date) => toZonedTime(d, TZ).getHours();
export const ammanDay = (d: Date) => formatInTimeZone(d, TZ, 'yyyy-MM-dd');
export const reservationsCloseAt = (pickupEnd: Date) => new Date(pickupEnd.getTime() - RESERVATION_CUTOFF_MS);
