import { lazy, Suspense } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import type { Bag, PublicReview, Vendor } from '../../api/types';
import { Stars, ReviewList } from '../../components/Stars';
import { useAsync } from '../../lib/useAsync';
import { vendorName } from '../../lib/format';
import { BagCard } from '../../components/BagCard';
import { EmptyState, ErrorState, Spinner, VendorAvatar } from '../../components/ui';
import { IconBag, IconPin } from '../../components/Icons';

const MiniMap = lazy(() => import('../../components/BagMap').then((m) => ({ default: m.MiniMap })));

/** Public shop profile: who they are, where they are, and their bags. */
export default function ShopPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const { data, error, loading, reload } = useAsync(() => api<{ vendor: Vendor; bags: Bag[]; stats: { bagsRescued: number }; reviews: PublicReview[] }>(`/vendors/${id}`), [id]);
  if (loading && !data) return <div className="grid min-h-[50vh] place-items-center text-brand-700"><Spinner /></div>;
  if (error || !data) return <ErrorState message={error ?? ''} onRetry={reload} />;
  const { vendor: v, bags, stats, reviews } = data;
  return (
    <div className="pb-6">
      <div className="bg-brand-700 px-4 pb-6 pt-5 text-white">
        <div className="flex items-center gap-3">
          <VendorAvatar name={vendorName(v)} logoUrl={v.logoUrl} category={v.category} size={72} />
          <div className="min-w-0">
            <h1 className="text-xl font-bold leading-snug" data-testid="shop-name">{vendorName(v)}</h1>
            <p className="text-brand-100">{t(`category.${v.category}`)} · {t(`hood.${v.neighbourhood}`)}</p>
            {v.ratingCount ? <div className="mt-1 inline-flex rounded-full bg-white/95 px-2 py-0.5"><Stars value={v.ratingAvg ?? 0} count={v.ratingCount} compact /></div> : null}
            {stats.bagsRescued > 0 && <p className="mt-1 text-sm text-brand-100">{t('shop.rescued', { count: stats.bagsRescued })}</p>}
          </div>
        </div>
      </div>
      <div className="-mt-3 space-y-3 px-4">
        <section className="space-y-2 rounded-card bg-white p-4 shadow-card">
          <p className="flex items-start gap-1.5"><IconPin width={18} height={18} className="mt-0.5 shrink-0" />{v.address}</p>
          <Suspense fallback={<div className="h-40 animate-pulse rounded-card bg-cream-100" />}><MiniMap lat={v.lat} lng={v.lng} /></Suspense>
          <a className="inline-block min-h-[40px] font-semibold text-brand-700 underline" target="_blank" rel="noreferrer"
            href={`https://www.openstreetmap.org/directions?to=${v.lat},${v.lng}#map=16/${v.lat}/${v.lng}`}>{t('bag.directions')}</a>
        </section>
        <h2 className="pt-2 text-lg font-bold">{t('shop.bags')}</h2>
        {bags.length === 0
          ? <EmptyState icon={<IconBag width={36} height={36} />} title={t('shop.noBags')} body={t('shop.noBagsBody')} action={<Link to="/explore" className="font-semibold text-brand-700 underline">{t('orders.browse')}</Link>} />
          : <ul className="space-y-3">{bags.map((b) => <li key={b.id}><BagCard bag={b} /></li>)}</ul>}
        {reviews.length > 0 && (
          <section className="rounded-card bg-white p-4 shadow-card">
            <h2 className="font-bold">{t('rating.reviews')}</h2>
            <ReviewList reviews={reviews} />
          </section>
        )}
      </div>
    </div>
  );
}
