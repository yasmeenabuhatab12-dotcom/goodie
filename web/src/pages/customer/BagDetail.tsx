import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, errorText } from '../../api/client';
import type { Bag, Order } from '../../api/types';
import { useAsync } from '../../lib/useAsync';
import { useAuth } from '../../auth/AuthContext';
import { bagDesc, bagTitle, jod, pickupWindow, savingPct, time, vendorName } from '../../lib/format';
import { Badge, Button, EmptyState, ErrorState, Price, Spinner, VendorAvatar } from '../../components/ui';
import { stockLabel, BagImage } from '../../components/BagCard';
import { Stars } from '../../components/Stars';
import { IconBag, IconClock, IconMinus, IconPin, IconPlus } from '../../components/Icons';

const MiniMap = lazy(() => import('../../components/BagMap').then((m) => ({ default: m.MiniMap })));
const MAX_PER_ORDER = 5;

export default function BagDetail() {
  const { id } = useParams();
  const { t } = useTranslation();
  const { user } = useAuth();
  const nav = useNavigate();
  const { data, error, loading, reload } = useAsync(() => api<{ bag: Bag }>(`/bags/${id}`), [id]);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (loading && !data) return <div className="grid min-h-[50vh] place-items-center text-brand-700"><Spinner /></div>;
  if (error || !data) return error?.includes(t('errors.BAG_NOT_FOUND'))
    ? <EmptyState icon={<IconBag width={36} height={36} />} title={t('bag.notFound')} action={<Link to="/explore" className="font-semibold text-brand-700 underline">{t('orders.browse')}</Link>} />
    : <ErrorState message={error ?? ''} onRetry={reload} />;

  const b = data.bag; const v = b.vendor!;
  const stock = stockLabel(b, t);
  const max = Math.min(MAX_PER_ORDER, b.quantityLeft);
  const canOrder = b.canReserve && v.cashEnabled;

  async function reserve() {
    if (!user) return nav('/login', { state: { from: `/bags/${b.id}` } });
    if (user.mustVerifyEmail) return nav('/verify-email', { state: { from: `/bags/${b.id}` } });
    setBusy(true); setErr(null);
    try {
      const { order } = await api<{ order: Order }>('/orders', { body: { bagId: b.id, quantity: qty, paymentMethod: 'CASH' } });
      nav(`/orders/${order.id}?new=1`, { replace: true });
    } catch (e) { setErr(errorText(e)); reload(true); } finally { setBusy(false); }
  }

  return (
    <div className="pb-40">
      <BagImage bag={b} className="h-48 w-full" />
      <div className="bg-brand-700 px-4 pb-6 pt-5 text-white">
        <div className="flex items-center gap-3">
          <VendorAvatar name={vendorName(v)} logoUrl={v.logoUrl} category={v.category} size={64} />
          <div className="min-w-0">
            <Link to={`/shops/${v.id}`} className="block truncate text-brand-100 underline decoration-brand-200/50 underline-offset-4" data-testid="shop-link">{vendorName(v)}</Link>
            <h1 className="text-xl font-bold leading-snug">{bagTitle(b)}</h1>
            <p className="text-sm text-brand-100">{t(`category.${b.category}`)} · {t(`hood.${v.neighbourhood}`)}</p>
            {v.ratingCount ? <div className="mt-1 rounded-full bg-white/95 px-2 py-0.5 inline-flex"><Stars value={v.ratingAvg ?? 0} count={v.ratingCount} compact /></div> : null}
          </div>
        </div>
      </div>

      <div className="-mt-3 space-y-3 px-4">
        <section className="rounded-card bg-white p-4 shadow-card">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <Badge tone={stock.tone}>{stock.text}</Badge>
              <p className="flex items-center gap-1.5 font-semibold"><IconClock width={18} height={18} />{pickupWindow(b.pickupStart, b.pickupEnd)}</p>
              {b.canReserve && <p className="text-sm text-ink-soft">{t('bag.closesAt', { time: time(b.reservationsCloseAt) })}</p>}
            </div>
            <div className="text-end">
              <Price value={b.originalValue} price={b.price} size="lg" />
              <Badge tone="orange">{t('bag.save', { pct: savingPct(b.originalValue, b.price) })}</Badge>
            </div>
          </div>
        </section>

        <section className="rounded-card bg-white p-4 shadow-card">
          <h2 className="font-bold">{t('bag.surprise')}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t('bag.surpriseBody')}</p>
          {bagDesc(b) && <p className="mt-2">{bagDesc(b)}</p>}
          {b.allergens.length > 0 && (
            <div className="mt-3"><p className="text-sm font-semibold">{t('bag.allergens')}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">{b.allergens.map((a) => <Badge key={a} tone="red">{t(`allergen.${a}`)}</Badge>)}</div></div>
          )}
          {b.dietaryTags.length > 0 && (
            <div className="mt-3"><p className="text-sm font-semibold">{t('bag.dietary')}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">{b.dietaryTags.map((a) => <Badge key={a} tone="green">{t(`diet.${a}`)}</Badge>)}</div></div>
          )}
        </section>

        <section className="space-y-3 rounded-card bg-white p-4 shadow-card">
          <div className="flex items-start justify-between gap-2">
            <p className="flex items-start gap-1.5"><IconPin width={18} height={18} className="mt-0.5 shrink-0" /><span>{v.address}</span></p>
            {b.distanceKm != null && <span className="shrink-0 text-sm text-ink-soft">{t('bag.km', { km: b.distanceKm })}</span>}
          </div>
          <Suspense fallback={<div className="h-40 animate-pulse rounded-card bg-cream-100" />}><MiniMap lat={v.lat} lng={v.lng} /></Suspense>
          <a className="inline-block min-h-[40px] font-semibold text-brand-700 underline" target="_blank" rel="noreferrer"
            href={`https://www.openstreetmap.org/directions?to=${v.lat},${v.lng}#map=16/${v.lat}/${v.lng}`}>{t('bag.directions')}</a>
        </section>
      </div>

      {/* Sticky reserve bar */}
      <div className="fixed inset-x-0 bottom-[57px] z-[550] border-t border-cream-200 bg-white px-4 pb-3 pt-3 shadow-[0_-4px_16px_rgba(0,0,0,.06)]">
        <div className="mx-auto max-w-3xl space-y-2">
          {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-center text-sm font-semibold text-red-800">{err}</p>}
          {!v.cashEnabled && <p className="text-center text-sm text-ink-soft">{t('bag.cashOff')}</p>}
          {canOrder && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2" aria-label={t('bag.quantity')}>
                <button aria-label="−" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} className="grid h-11 w-11 place-items-center rounded-full border-2 border-cream-200 disabled:opacity-40"><IconMinus /></button>
                <span className="w-6 text-center text-lg font-bold" data-testid="qty">{qty}</span>
                <button aria-label="+" onClick={() => setQty((q) => Math.min(max, q + 1))} disabled={qty >= max} className="grid h-11 w-11 place-items-center rounded-full border-2 border-cream-200 disabled:opacity-40"><IconPlus /></button>
              </div>
              <div className="text-end"><p className="text-xs text-ink-soft">{t('bag.total')}</p><p className="text-lg font-bold" dir="ltr">{jod(b.price * qty)}</p></div>
            </div>
          )}
          <Button className="w-full" variant="accent" onClick={reserve} loading={busy} disabled={!canOrder} data-testid="reserve">
            {!canOrder ? stock.text : user ? `${t('bag.reserve')} · ${t('bag.payCash')}` : t('bag.loginToReserve')}
          </Button>
          <p className="text-center text-xs text-ink-soft">{t('bag.cardSoon')}</p>
        </div>
      </div>
    </div>
  );
}
