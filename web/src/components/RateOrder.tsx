import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, errorText } from '../api/client';
import { Button } from './ui';
import { Stars } from './Stars';

/** Star picker + optional comment for a collected order. */
export function RateOrder({ orderId, review, onDone }: {
  orderId: string; review?: { rating: number; comment?: string | null } | null; onDone: (r: { rating: number; comment?: string | null }) => void;
}) {
  const { t } = useTranslation();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (review) return (
    <section className="rounded-card bg-white p-4 text-center shadow-card">
      <p className="text-sm font-semibold text-ink-soft">{t('rating.yours')}</p>
      <div className="mt-1 flex justify-center"><Stars value={review.rating} /></div>
      {review.comment && <p className="mt-2 text-ink">“{review.comment}”</p>}
    </section>
  );

  async function submit() {
    setBusy(true); setErr(null);
    try {
      const r = await api<{ review: { rating: number; comment?: string | null } }>(`/orders/${orderId}/review`, { body: { rating, comment: comment.trim() || undefined } });
      onDone(r.review);
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }

  return (
    <section className="rounded-card border-2 border-accent-100 bg-white p-4 text-center shadow-card" data-testid="rate-order">
      <h2 className="font-bold">{t('rating.ask')}</h2>
      <div className="mt-2 flex justify-center gap-1" role="radiogroup" aria-label={t('rating.ask')}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={t('rating.stars', { count: i })} onClick={() => setRating(i)}
            className="grid h-12 w-12 place-items-center rounded-full active:scale-95" data-testid={`star-${i}`}>
            <svg width="36" height="36" viewBox="0 0 24 24" aria-hidden fill={i <= rating ? '#E8792B' : '#E5DCCB'}><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" /></svg>
          </button>
        ))}
      </div>
      {rating > 0 && <p className="text-sm font-semibold text-accent-600">{t(`rating.word${rating}`)}</p>}
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} rows={2} placeholder={t('rating.commentPlaceholder')}
        className="mt-3 w-full rounded-xl border-2 border-cream-200 p-3 text-base focus:border-brand-500 focus:outline-none" />
      {err && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{err}</p>}
      <Button className="mt-3 w-full" size="md" disabled={!rating} loading={busy} onClick={submit} data-testid="submit-rating">{t('rating.submit')}</Button>
    </section>
  );
}
