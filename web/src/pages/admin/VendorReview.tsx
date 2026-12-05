import { lazy, Suspense, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, errorText } from '../../api/client';
import type { AdminVendor, Bag, PublicReview, VendorStatus } from '../../api/types';
import { Stars, ReviewList } from '../../components/Stars';
import { useAsync } from '../../lib/useAsync';
import { bagTitle, dayLabel, jod, pickupWindow, vendorName } from '../../lib/format';
import { Badge, Button, ErrorState, Spinner, STATUS_TONE, Toast, VendorAvatar } from '../../components/ui';
import { IconChevron } from '../../components/Icons';
import { ReasonSheet } from './RejectDialog';

const MiniMap = lazy(() => import('../../components/BagMap').then((m) => ({ default: m.MiniMap })));

interface Review {
  vendor: AdminVendor & { owner: AdminVendor['owner'] & { joinedAt: string } };
  stats: { bagsTotal: number; bagsActive: number; ordersTotal: number; collected: number; noShow: number; cancelled: number; reserved: number; noShowRate: number | null; collectedRevenue: number };
  recentBags: Bag[];
  reviews: PublicReview[];
}

const waLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;

export default function VendorReview() {
  const { id } = useParams();
  const { t } = useTranslation();
  const { data, error, loading, reload } = useAsync(() => api<Review>(`/admin/vendors/${id}`), [id]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'green' | 'red' } | null>(null);
  const [asking, setAsking] = useState<'REJECTED' | 'SUSPENDED' | null>(null);

  if (loading && !data) return <div className="grid min-h-[50vh] place-items-center text-brand-700"><Spinner /></div>;
  if (error || !data) return <ErrorState message={error ?? ''} onRetry={reload} />;
  const { vendor: v, stats: s, recentBags, reviews } = data;

  async function setStatus(status: VendorStatus, note?: string) {
    setBusy(true);
    try {
      await api(`/admin/vendors/${v.id}/status`, { method: 'PATCH', body: { status, note } });
      setAsking(null);
      await reload(true);
      setToast({ msg: t(status === 'APPROVED' ? 'review.approved' : status === 'REJECTED' ? 'admin.rejectedToast' : 'review.suspended', { name: vendorName(v) }), tone: 'green' });
    } catch (e) { setToast({ msg: errorText(e), tone: 'red' }); } finally { setBusy(false); }
  }
  async function markChecked() {
    setBusy(true);
    try { await api(`/admin/vendors/${v.id}/checked`, { method: 'POST' }); await reload(true); setToast({ msg: t('admin.checkedToast'), tone: 'green' }); }
    catch (e) { setToast({ msg: errorText(e), tone: 'red' }); } finally { setBusy(false); }
  }

  const Stat = ({ label, value, tone }: { label: string; value: string | number; tone?: string }) => (
    <div className="rounded-2xl bg-cream-100 p-3 text-center">
      <p className={`text-xl font-bold ${tone ?? 'text-ink'}`} dir="ltr">{value}</p>
      <p className="text-xs text-ink-soft">{label}</p>
    </div>
  );

  return (
    <div className="space-y-3 px-4 pt-4 pb-28">
      <Link to="/admin" className="inline-flex min-h-[40px] items-center gap-1 font-semibold text-brand-700"><IconChevron width={18} height={18} />{t('admin.title')}</Link>

      {v.changedAfterApprovalAt && (
        <div className="flex items-center justify-between gap-3 rounded-card border-2 border-accent-100 bg-accent-50 p-4">
          <p className="text-sm"><span className="font-semibold">{t('admin.changed')}</span> · {dayLabel(v.changedAfterApprovalAt)}<br />{t('admin.changedHint')}</p>
          <Button size="sm" variant="outline" loading={busy} onClick={markChecked} data-testid="review-mark-checked">{t('admin.markChecked')}</Button>
        </div>
      )}
      {v.reviewNote && (
        <div className="rounded-card border-2 border-red-200 bg-red-50 p-4 text-sm">
          <p className="font-semibold text-red-800">{t('admin.yourNote')}</p>
          <p className="mt-1 whitespace-pre-line">{v.reviewNote}</p>
        </div>
      )}
      <section className="rounded-card bg-white p-4 shadow-card">
        <div className="flex items-start gap-3">
          <VendorAvatar name={vendorName(v)} logoUrl={v.logoUrl} category={v.category} size={64} />
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold leading-snug" data-testid="review-name">{vendorName(v)}</h1>
            {v.businessNameAr && <p className="text-sm text-ink-soft">{v.businessNameAr === vendorName(v) ? v.businessName : v.businessNameAr}</p>}
            <p className="text-sm text-ink-soft">{t(`category.${v.category}`)} · {t(`hood.${v.neighbourhood}`)}</p>
            {v.ratingCount ? <Stars value={v.ratingAvg ?? 0} count={v.ratingCount} compact /> : null}
          </div>
          <Badge tone={STATUS_TONE[v.status]}>{t(`status.${v.status}`)}</Badge>
        </div>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-ink-soft">{t('admin.submitted')}</dt><dd>{dayLabel(v.submittedAt ?? v.createdAt)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-ink-soft">{t('review.cash')}</dt><dd>{v.cashEnabled ? t('review.yes') : t('review.no')}</dd></div>
        </dl>
      </section>

      <section className="rounded-card bg-white p-4 shadow-card">
        <h2 className="mb-2 font-bold">{t('admin.owner')}</h2>
        <p className="font-semibold"><bdi>{v.owner.name}</bdi></p>
        <p className="text-sm text-ink-soft" dir="ltr">{v.owner.phone}</p>
        {v.owner.email && <p className="text-sm text-ink-soft" dir="ltr">{v.owner.email}</p>}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={`tel:${v.owner.phone}`} className="flex min-h-[44px] items-center justify-center rounded-2xl border-2 border-brand-700 font-semibold text-brand-700">{t('review.call')}</a>
          <a href={waLink(v.owner.phone)} target="_blank" rel="noreferrer" className="flex min-h-[44px] items-center justify-center rounded-2xl border-2 border-[#1E7B43] font-semibold text-[#1E7B43]">WhatsApp</a>
        </div>
      </section>

      <section className="space-y-2 rounded-card bg-white p-4 shadow-card">
        <h2 className="font-bold">{t('review.location')}</h2>
        <p className="text-sm">{v.address}</p>
        <Suspense fallback={<div className="h-40 animate-pulse rounded-card bg-cream-100" />}><MiniMap lat={v.lat} lng={v.lng} /></Suspense>
        <a className="inline-block min-h-[40px] font-semibold text-brand-700 underline" target="_blank" rel="noreferrer"
          href={`https://www.openstreetmap.org/?mlat=${v.lat}&mlon=${v.lng}#map=17/${v.lat}/${v.lng}`}>{t('review.openMap')}</a>
      </section>

      <section className="rounded-card bg-white p-4 shadow-card">
        <h2 className="mb-3 font-bold">{t('review.activity')}</h2>
        <div className="grid grid-cols-3 gap-2">
          <Stat label={t('review.bagsPosted')} value={s.bagsTotal} />
          <Stat label={t('review.bagsLive')} value={s.bagsActive} />
          <Stat label={t('review.orders')} value={s.ordersTotal} />
          <Stat label={t('status.COLLECTED')} value={s.collected} tone="text-brand-700" />
          <Stat label={t('status.NO_SHOW')} value={s.noShow} tone={s.noShow ? 'text-red-700' : undefined} />
          <Stat label={t('review.noShowRate')} value={s.noShowRate == null ? '—' : `${s.noShowRate}%`} />
        </div>
        <p className="mt-3 text-sm text-ink-soft">{t('review.revenue')}: <span className="font-semibold text-ink" dir="ltr">{jod(s.collectedRevenue)}</span></p>
      </section>

      <section className="rounded-card bg-white p-4 shadow-card">
        <h2 className="mb-2 font-bold">{t('review.recentBags')}</h2>
        {recentBags.length === 0 ? <p className="text-sm text-ink-soft">{t('review.noBags')}</p> : (
          <ul className="divide-y divide-cream-100">
            {recentBags.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <div className="min-w-0"><p className="truncate font-semibold">{bagTitle(b)}</p><p className="truncate text-ink-soft">{pickupWindow(b.pickupStart, b.pickupEnd)}</p></div>
                <div className="shrink-0 text-end"><p className="font-bold text-brand-700" dir="ltr">{jod(b.price)}</p><p className="text-xs text-ink-soft">{t('vendor.sold', { sold: b.quantity - b.quantityLeft, total: b.quantity })}</p></div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-card bg-white p-4 shadow-card">
        <h2 className="mb-1 font-bold">{t('rating.reviews')}</h2>
        {v.ratingCount ? <div className="mb-1"><Stars value={v.ratingAvg ?? 0} count={v.ratingCount} /></div> : null}
        <ReviewList reviews={reviews} />
      </section>

      {/* Sticky decision bar */}
      <div className="fixed inset-x-0 bottom-[57px] z-[550] border-t border-cream-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-3xl gap-2">
          {v.status !== 'APPROVED' && <Button className="flex-1" loading={busy} onClick={() => setStatus('APPROVED')} data-testid="review-approve">{v.status === 'SUSPENDED' ? t('admin.reactivate') : t('admin.approve')}</Button>}
          {v.status === 'PENDING' && <Button variant="danger" className="flex-1" disabled={busy} onClick={() => setAsking('REJECTED')} data-testid="review-reject">{t('admin.reject')}</Button>}
          {v.status === 'APPROVED' && <Button variant="danger" className="flex-1" disabled={busy} onClick={() => setAsking('SUSPENDED')} data-testid="review-suspend">{t('admin.suspend')}</Button>}
        </div>
      </div>
      {asking && <ReasonSheet mode={asking} busy={busy} onCancel={() => setAsking(null)} onConfirm={(note) => setStatus(asking, note)} />}
      <Toast msg={toast?.msg ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}
