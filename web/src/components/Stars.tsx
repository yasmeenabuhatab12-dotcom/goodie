import { useId } from 'react';
import { useTranslation } from 'react-i18next';

/** Star rating display. compact = "★ 4.7 (23)". */
export function Stars({ value, count, compact }: { value: number; count?: number; compact?: boolean }) {
  const { t } = useTranslation();
  const gid = `half${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const label = t('rating.label', { value: value.toFixed(1), count: count ?? 0 });
  if (compact) return (
    <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-ink" aria-label={label} title={label}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="#E8792B" aria-hidden><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" /></svg>
      <span dir="ltr">{value.toFixed(1)}</span>{count != null && <span className="font-normal text-ink-soft" dir="ltr">({count})</span>}
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1" aria-label={label} title={label}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width="18" height="18" viewBox="0 0 24 24" aria-hidden fill={value >= i - 0.25 ? '#E8792B' : value >= i - 0.75 ? `url(#${gid})` : '#E5DCCB'}>
          <defs><linearGradient id={gid}><stop offset="50%" stopColor="#E8792B" /><stop offset="50%" stopColor="#E5DCCB" /></linearGradient></defs>
          <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />
        </svg>
      ))}
      {count != null && <span className="text-sm text-ink-soft" dir="ltr">{value.toFixed(1)} ({count})</span>}
    </span>
  );
}

/** List of customer reviews (name, stars, comment, date). */
export function ReviewList({ reviews }: { reviews: { rating: number; comment?: string | null; createdAt: string; by: string }[] }) {
  const { t, i18n } = useTranslation();
  if (!reviews.length) return <p className="text-sm text-ink-soft">{t('rating.noReviews')}</p>;
  const fmt = new Intl.DateTimeFormat(i18n.language === 'ar' ? 'ar-JO-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Amman' });
  return (
    <ul className="divide-y divide-cream-100">
      {reviews.map((r, i) => (
        <li key={i} className="py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold"><bdi>{r.by}</bdi></span>
            <span className="text-xs text-ink-soft">{fmt.format(new Date(r.createdAt))}</span>
          </div>
          <Stars value={r.rating} />
          {r.comment && <p className="mt-1 text-ink">{r.comment}</p>}
        </li>
      ))}
    </ul>
  );
}
