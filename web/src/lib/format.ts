import i18n from '../i18n';
export const TZ = 'Asia/Amman';

const locale = () => (i18n.language === 'ar' ? 'ar-JO-u-nu-latn' : 'en-GB');

/** fils → "2.500 JOD" / "2.500 د.أ" — always 3 decimals. */
export function jod(fils: number) {
  const n = (fils / 1000).toFixed(3);
  return i18n.language === 'ar' ? `${n} د.أ` : `${n} JOD`;
}

export const time = (d: string | Date) =>
  new Intl.DateTimeFormat(locale(), { hour: 'numeric', minute: '2-digit', timeZone: TZ }).format(new Date(d));

const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);

/** "Today" / "Tomorrow" / "Sat 29 Nov" in Amman time. */
export function dayLabel(d: string | Date) {
  const k = dayKey(new Date(d));
  if (k === dayKey(new Date())) return i18n.t('bag.today');
  if (k === dayKey(new Date(Date.now() + 86_400_000))) return i18n.t('bag.tomorrow');
  return new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ }).format(new Date(d));
}

export const pickupWindow = (start: string, end: string) => `${dayLabel(start)} · ${time(start)} – ${time(end)}`;

export const savingPct = (value: number, price: number) => Math.round((1 - price / value) * 100);

/** Amman wall-clock "yyyy-MM-dd" and "HH:mm" for form inputs. */
export function ammanParts(d: string | Date) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(d)).reduce<Record<string, string>>((a, x) => ((a[x.type] = x.value), a), {});
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** Amman wall-clock date + time → ISO instant. Handles Jordan's fixed UTC+3 and any future DST via Intl. */
export function fromAmman(day: string, hhmm: string) {
  const guess = new Date(`${day}T${hhmm}:00Z`);
  const shown = ammanParts(guess);
  const shownMs = Date.parse(`${shown.day}T${shown.time}:00Z`);
  return new Date(guess.getTime() - (shownMs - guess.getTime())).toISOString();
}

export const ammanToday = () => ammanParts(new Date()).day;
export const ammanTomorrow = () => ammanParts(new Date(Date.now() + 86_400_000)).day;

/** JOD text input → fils, tolerating Arabic digits and comma decimal. */
export function parseJod(s: string): number | null {
  const t = s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace('٫', '.').replace(',', '.').trim();
  if (!/^\d+(\.\d{0,3})?$/.test(t)) return null;
  return Math.round(parseFloat(t) * 1000);
}
export const filsToInput = (f: number) => (f / 1000).toFixed(3);

export const bagTitle = (b: { titleAr: string; titleEn: string }) => (i18n.language === 'ar' ? b.titleAr : b.titleEn);
export const bagDesc = (b: { descriptionAr?: string | null; descriptionEn?: string | null }) => (i18n.language === 'ar' ? b.descriptionAr : b.descriptionEn);
export const vendorName = (v: { businessName: string; businessNameAr?: string | null }) => (i18n.language === 'ar' && v.businessNameAr ? v.businessNameAr : v.businessName);
